from __future__ import annotations

import sys
from pathlib import Path
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.data import DELIVERIES, make_players  # noqa: E402
from app.main import app  # noqa: E402
from app import player_analysis, store  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setattr(store, "_database_path", lambda: tmp_path / "players.sqlite")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    with TestClient(app) as test_client:
        yield test_client


def test_player_analysis_metrics_are_derived_from_current_deliveries(
    client: TestClient,
) -> None:
    response = client.get("/api/players/analysis")

    assert response.status_code == 200
    result = response.json()
    expected = make_players(DELIVERIES, store.get_runtime()["current_ball"])
    player = result["players"][0]
    source = next(item for item in expected if item["name"] == player["name"])
    assert player["runs"] == source["runs"]
    assert player["balls"] == source["balls"]
    assert player["strike_rate"] == source["strike_rate"]
    assert player["boundary_share_percent"] == round(
        (source["fours"] * 4 + source["sixes"] * 6) * 100 / source["runs"], 1
    )
    assert "not live data" in result["basis"]


def test_ai_status_reports_groq_configuration(client: TestClient) -> None:
    response = client.get("/api/ai/status")

    assert response.status_code == 200
    result = response.json()
    assert result["groq_enabled"] is False
    assert result["groq_model"] == "openai/gpt-oss-20b"
    assert "cannot supply scores" in result["note"]


def test_player_comparison_uses_only_two_players_in_current_replay(
    client: TestClient,
) -> None:
    players = client.get("/api/players/analysis").json()["players"]
    response = client.post(
        "/api/players/compare",
        json={"player_a": players[0]["name"], "player_b": players[1]["name"]},
    )

    assert response.status_code == 200
    result = response.json()
    assert [player["name"] for player in result["players"]] == [
        players[0]["name"],
        players[1]["name"],
    ]
    assert result["insights"]
    assert result["all_verified_insights"] == result["insights"]
    assert result["mode"] == "verified deterministic comparison"
    assert "not configured" in result["ai_warning"]


def test_player_comparison_rejects_same_or_unavailable_players(
    client: TestClient,
) -> None:
    players = client.get("/api/players/analysis").json()["players"]
    same = client.post(
        "/api/players/compare",
        json={"player_a": players[0]["name"], "player_b": players[0]["name"]},
    )
    missing = client.post(
        "/api/players/compare",
        json={"player_a": "Unknown player", "player_b": players[0]["name"]},
    )

    assert same.status_code == 422
    assert missing.status_code == 404


def test_groq_can_only_select_server_generated_insights(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, object]:
            return {
                "choices": [
                    {"message": {"content": '{"ids":["higher_runs"]}'}}
                ]
            }

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *args: object, **kwargs: object) -> FakeResponse:
            assert args and kwargs
            assert args[0] == "https://api.groq.com/openai/v1/chat/completions"
            return FakeResponse()

    players = client.get("/api/players/analysis").json()["players"]
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(player_analysis.ai.httpx, "AsyncClient", lambda **_: FakeClient())

    response = client.post(
        "/api/players/compare",
        json={"player_a": players[0]["name"], "player_b": players[1]["name"]},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["mode"] == "Groq-selected verified insights"
    assert [insight["id"] for insight in result["insights"]] == ["higher_runs"]
    assert result["insights"][0] in result["all_verified_insights"]


def test_invalid_groq_selection_falls_back_to_verified_insights(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, object]:
            return {
                "choices": [
                    {"message": {"content": '{"ids":["invented_stat"]}'}}
                ]
            }

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *args: object, **kwargs: object) -> FakeResponse:
            assert args and kwargs
            assert args[0] == "https://api.groq.com/openai/v1/chat/completions"
            return FakeResponse()

    players = client.get("/api/players/analysis").json()["players"]
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(player_analysis.ai.httpx, "AsyncClient", lambda **_: FakeClient())

    response = client.post(
        "/api/players/compare",
        json={"player_a": players[0]["name"], "player_b": players[1]["name"]},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["mode"] == "verified deterministic comparison"
    assert result["insights"] == result["all_verified_insights"]
    assert "Groq could not select evidence" in result["ai_warning"]


def test_empty_groq_selection_does_not_hide_verified_insights(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, object]:
            return {"choices": [{"message": {"content": '{"ids":[]} '}}]}

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *args: object, **kwargs: object) -> FakeResponse:
            assert args and kwargs
            assert args[0] == "https://api.groq.com/openai/v1/chat/completions"
            return FakeResponse()

    players = client.get("/api/players/analysis").json()["players"]
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(player_analysis.ai.httpx, "AsyncClient", lambda **_: FakeClient())

    response = client.post(
        "/api/players/compare",
        json={"player_a": players[0]["name"], "player_b": players[1]["name"]},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["mode"] == "verified deterministic comparison"
    assert result["insights"] == result["all_verified_insights"]
    assert "no insight IDs" in result["ai_warning"]
