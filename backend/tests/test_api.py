from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.data import DELIVERIES, START_CURSOR  # noqa: E402
from app.main import app  # noqa: E402
from app import main as match_api  # noqa: E402
from app import store  # noqa: E402
from app import ollama  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(store, "_database_path", lambda: tmp_path / "test.sqlite")
    monkeypatch.setenv("MATCHMIND_OLLAMA_ENABLED", "false")
    with TestClient(app) as test_client:
        yield test_client


def test_match_is_simulated_and_score_matches_recorded_deliveries(client: TestClient) -> None:
    response = client.get("/api/match")

    assert response.status_code == 200
    match = response.json()
    assert match["status"] == "SIMULATED REPLAY"
    assert match["score"] == DELIVERIES[START_CURSOR - 1]["total"]
    assert match["wickets"] == DELIVERIES[START_CURSOR - 1]["wickets"]
    assert match["overs"] == "15.4"
    assert match["target"] == 191
    assert match["first_innings_score"] == 190
    assert "Cricsheet" in match["data_notice"]
    assert match["strategy"]["notice"].startswith("Illustrative suggestion only")


def test_simulation_pause_and_step_are_consistent(client: TestClient) -> None:
    paused = client.post("/api/simulation/control", json={"paused": True})
    assert paused.status_code == 200
    assert paused.json()["paused"] is True
    assert client.post("/api/simulation/step").status_code == 409

    client.post("/api/simulation/control", json={"paused": False})
    stepped = client.post("/api/simulation/step")
    assert stepped.status_code == 200
    assert stepped.json()["event"]["ball"] == START_CURSOR + 1
    assert stepped.json()["match"]["balls_bowled"] == stepped.json()["event"]["legal_balls"]
    assert stepped.json()["event"]["strategy"]["notice"].startswith("Illustrative suggestion only")


def test_multiple_websocket_clients_share_one_replay_driver(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(match_api, "_LIVE_STEP_SECONDS", 0.03)
    monkeypatch.setattr(match_api, "_LIVE_HEARTBEAT_SECONDS", 0.01)

    def receive_delivery(websocket: Any, after_ball: int) -> dict[str, Any]:
        for _ in range(20):
            message = websocket.receive_json()
            if (
                message.get("type") == "delivery"
                and message["event"]["ball"] > after_ball
            ):
                return message
        pytest.fail("The replay driver did not emit a delivery update.")

    with client.websocket_connect("/ws/live") as driver:
        driver_snapshot = driver.receive_json()
        assert driver_snapshot["type"] == "snapshot"
        with client.websocket_connect("/ws/live") as observer:
            observer_snapshot = observer.receive_json()
            assert observer_snapshot["type"] == "snapshot"
            assert len(match_api._live_clients) == 2
            assert match_api._live_driver in match_api._live_clients
            first_update = receive_delivery(
                driver,
                driver_snapshot["match"]["delivery_number"],
            )
            second_update = receive_delivery(
                observer,
                observer_snapshot["match"]["delivery_number"],
            )

    assert first_update["event"]["ball"] == driver_snapshot["match"]["delivery_number"] + 1
    assert second_update["event"]["ball"] == observer_snapshot["match"]["delivery_number"] + 1


def test_entering_high_pressure_phase_triggers_a_tactical_alert(client: TestClient) -> None:
    for _ in range(12):
        response = client.post("/api/simulation/step")
        assert response.status_code == 200
        event = response.json()["event"]
        if event["strategy"]["notify"]:
            assert event["strategy"]["high_pressure"] is True
            assert event["attention"]["notify"] is True
            assert "Tactical idea:" in event["strategy"]["notification_summary"]
            return
    pytest.fail("The replay should enter a high-pressure phase within the first 12 deliveries.")


def test_catchup_uses_recorded_score_progression(client: TestClient) -> None:
    response = client.post("/api/catchup", json={"from_over": 15, "to_over": 16})

    assert response.status_code == 200
    result = response.json()
    assert result["verified_facts"]["deliveries"] == 4
    assert result["verified_facts"]["score_at_end"] == DELIVERIES[START_CURSOR - 1]["total"]
    assert result["simulated"] is True
    assert result["ai_mode"] == "verified data summary"
    assert result["ai_summary"]


def test_assistant_answers_from_match_facts(client: TestClient) -> None:
    response = client.post("/api/assistant", json={"question": "What does Mumbai need to win?"})

    assert response.status_code == 200
    result = response.json()
    assert str(result["facts"]["runs_needed"]) in result["answer"]
    assert str(result["facts"]["balls_left"]) in result["answer"]
    assert result["mode"] == "verified deterministic response"
    assert result["simulated"] is True


def test_invalid_catchup_range_is_rejected(client: TestClient) -> None:
    response = client.post("/api/catchup", json={"from_over": 15, "to_over": 15})

    assert response.status_code == 422


def test_local_model_can_only_select_verified_fact_ids(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, str]:
            return {"response": '{"fact_ids":["runs_needed"]}'}

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *_: object, **__: object) -> FakeResponse:
            return FakeResponse()

    monkeypatch.setenv("MATCHMIND_OLLAMA_ENABLED", "true")
    monkeypatch.setattr(ollama.httpx, "AsyncClient", lambda **_: FakeClient())

    response = client.post("/api/assistant", json={"question": "What is needed?"})

    assert response.status_code == 200
    result = response.json()
    assert result["selected_fact_ids"] == ["runs_needed"]
    assert result["mode"] == "Qwen-selected verified facts"
    assert str(result["facts"]["runs_needed"]) in result["answer"]


def test_local_model_cannot_add_unverified_fact_ids(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, str]:
            return {"response": '{"fact_ids":["invented_score"]}'}

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *_: object, **__: object) -> FakeResponse:
            return FakeResponse()

    monkeypatch.setenv("MATCHMIND_OLLAMA_ENABLED", "true")
    monkeypatch.setattr(ollama.httpx, "AsyncClient", lambda **_: FakeClient())

    response = client.post("/api/assistant", json={"question": "What is needed?"})

    assert response.status_code == 200
    result = response.json()
    assert result["selected_fact_ids"] is None
    assert result["mode"] == "verified deterministic response"
    assert result["ai_warning"].startswith("Local AI unavailable")


def test_local_model_catchup_selects_only_verified_summary_facts(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, str]:
            return {"response": '{"fact_ids":["match_situation"]}'}

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *_: object, **__: object) -> FakeResponse:
            return FakeResponse()

    monkeypatch.setenv("MATCHMIND_OLLAMA_ENABLED", "true")
    monkeypatch.setattr(ollama.httpx, "AsyncClient", lambda **_: FakeClient())

    response = client.post("/api/catchup", json={"from_over": 15, "to_over": 16})

    assert response.status_code == 200
    result = response.json()
    assert result["ai_mode"] == "Qwen-selected verified facts"
    assert result["ai_summary"] == result["situation_change"]
