from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Iterator

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import sports, store  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setattr(store, "_database_path", lambda: tmp_path / "sports.sqlite")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("BALLDONTLIE_API_KEY", raising=False)
    monkeypatch.delenv("MATCHMIND_OPENF1_USE_APPROVED", raising=False)
    with TestClient(app) as test_client:
        yield test_client


def test_sport_catalog_labels_feed_availability(client: TestClient) -> None:
    response = client.get("/api/sports")

    assert response.status_code == 200
    result = response.json()
    assert {item["id"] for item in result["sports"]} == {
        "football",
        "cricket",
        "basketball",
        "tennis",
        "formula1",
        "badminton",
        "kabaddi",
    }
    assert all(item["regulations"] for item in result["sports"])
    badminton = next(item for item in result["sports"] if item["id"] == "badminton")
    assert "No live feed is connected" in badminton["data_notice"]
    kabaddi = next(item for item in result["sports"] if item["id"] == "kabaddi")
    assert kabaddi["regulations"][0]["title"] == "Raid, scoring, and match format"


def test_kabaddi_profile_and_jargon_are_available(client: TestClient) -> None:
    profile = client.get("/api/sports/kabaddi")
    commentary = client.post(
        "/api/commentary/explain",
        json={"sport": "kabaddi", "text": "A raid scores a bonus line point.", "level": "beginner"},
    )

    assert profile.status_code == 200
    assert profile.json()["name"] == "Kabaddi"
    assert "raid_points" in profile.json()["metrics"]
    assert commentary.status_code == 200
    assert commentary.json()["detected_terms"] == ["raid", "bonus line"]
    assert commentary.json()["answer"] == (
        "AI response unavailable. Check the Groq configuration and try again."
    )


def test_commentary_explainer_does_not_return_glossary_templates(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/commentary/explain",
        json={
            "sport": "football",
            "text": "The counter-press created a high xG chance.",
            "level": "beginner",
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["detected_terms"] == ["counter-press", "xg"]
    assert result["answer"] == (
        "AI response unavailable. Check the Groq configuration and try again."
    )
    assert result["ai_mode"] == "Groq unavailable"
    assert "explanations" not in result
    assert "GROQ_API_KEY" in result["ai_warning"]


def test_commentary_ai_bypass_is_rejected(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/commentary/explain",
        json={
            "sport": "cricket",
            "text": "The batter finds the boundary in the over.",
            "level": "beginner",
            "use_ai": False,
        },
    )

    assert response.status_code == 422


def test_commentary_event_uses_groq_with_structured_event_context(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {
                "choices": [
                    {"message": {"content": "The late goal puts Harbor ahead."}}
                ]
            }

    class FakeClient:
        payload: dict[str, Any] | None = None

        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *_: object, **kwargs: Any) -> FakeResponse:
            self.payload = kwargs["json"]
            return FakeResponse()

    fake_client = FakeClient()
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(sports.httpx, "AsyncClient", lambda **_: fake_client)
    response = client.post(
        "/api/commentary/event",
        json={
            "sport": "football",
            "level": "intermediate",
            "event": {"player": "Harbor #8", "period": "81′", "score": "2 - 1"},
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["answer"] == "The late goal puts Harbor ahead."
    assert result["ai_mode"] == "Groq AI-generated event commentary"
    sent = json.loads(fake_client.payload["messages"][1]["content"])
    assert sent["sport"] == "Football"
    assert sent["explanation_level"] == "intermediate"
    assert sent["context"]["event"]["player"] == "Harbor #8"


def test_commentary_request_rejects_oversized_input(client: TestClient) -> None:
    oversized_text = client.post(
        "/api/commentary/explain",
        json={
            "sport": "cricket",
            "text": "a" * 5001,
        },
    )
    oversized_context = client.post(
        "/api/commentary/explain",
        json={
            "sport": "cricket",
            "text": "economy rate",
            "context": {"event": "a" * 5001},
        },
    )

    assert oversized_text.status_code == 422
    assert oversized_context.status_code == 422


def test_commentary_explainer_rejects_unknown_sports(client: TestClient) -> None:
    response = client.post(
        "/api/commentary/explain",
        json={"sport": "rugby", "text": "pass"},
    )

    assert response.status_code == 404


def test_sport_question_without_groq_uses_clear_failure_message(
    client: TestClient,
) -> None:
    explained = client.post(
        "/api/sports/football/ask",
        json={"question": "What is xG?", "level": "beginner"},
    )
    unsupported = client.post(
        "/api/sports/football/ask",
        json={"question": "Who is winning this match?"},
    )

    assert explained.status_code == 200
    result = explained.json()
    assert result["evidence"][0]["title"] == "xg"
    assert result["answer"] == (
        "AI response unavailable. Check the Groq configuration and try again."
    )
    assert result["match_context_available"] is False
    assert result["mode"] == "Groq unavailable"
    assert unsupported.status_code == 200
    assert unsupported.json()["evidence"] == []
    assert unsupported.json()["answer"] == result["answer"]


def test_commentary_explainer_generates_a_natural_language_answer_from_groq(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {
                "choices": [
                    {
                        "message": {
                            "content": (
                                "Economy rate tells you how many runs a bowler "
                                "concedes on average per over."
                            )
                        }
                    }
                ]
            }

    class FakeClient:
        payload: dict[str, Any] | None = None

        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *_: object, **kwargs: Any) -> FakeResponse:
            self.payload = kwargs["json"]
            return FakeResponse()

    fake_client = FakeClient()
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(sports.httpx, "AsyncClient", lambda **_: fake_client)
    response = client.post(
        "/api/commentary/explain",
        json={
            "sport": "cricket",
            "text": "That was a good economy rate from the bowler.",
            "level": "beginner",
            "question": "Explain economy rate.",
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["answer"] == (
        "Economy rate tells you how many runs a bowler concedes on average per over."
    )
    assert result["ai_mode"] == "Groq AI-generated commentary explanation"
    assert result["ai_warning"] is None
    assert result["detected_terms"] == ["economy rate"]
    sent = json.loads(fake_client.payload["messages"][1]["content"])
    assert sent["question"] == "Explain economy rate."
    assert sent["sport"] == "Cricket"
    assert sent["explanation_level"] == "beginner"
    assert sent["context"]["selected_text"] == (
        "That was a good economy rate from the bowler."
    )
    assert "average runs a bowler gives away per over" in str(sent["context"])
    assert "Stay strictly on topic" in fake_client.payload["messages"][0]["content"]


def test_sport_question_without_matched_terms_still_uses_groq(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {
                "choices": [
                    {
                        "message": {
                            "content": "I cannot identify a current match winner because no live match data is connected."
                        }
                    }
                ]
            }

    class FakeClient:
        payload: dict[str, Any] | None = None

        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, *_: object, **kwargs: Any) -> FakeResponse:
            self.payload = kwargs["json"]
            return FakeResponse()

    fake_client = FakeClient()
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(sports.httpx, "AsyncClient", lambda **_: fake_client)
    response = client.post(
        "/api/sports/football/ask",
        json={"question": "Who is winning this match?", "level": "expert"},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["mode"] == "Groq AI-generated sport answer"
    assert result["answer"].startswith("I cannot identify")
    assert result["evidence"] == []
    sent = json.loads(fake_client.payload["messages"][1]["content"])
    assert sent["question"] == "Who is winning this match?"
    assert sent["sport"] == "Football"
    assert sent["explanation_level"] == "expert"
    assert sent["context"]["match_context_available"] is False


def test_audio_transcription_requires_consent_and_provider_key(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    denied = client.post(
        "/api/commentary/transcribe?sport=football",
        content=b"audio",
        headers={"Content-Type": "audio/wav"},
    )
    unavailable = client.post(
        "/api/commentary/transcribe?sport=football",
        content=b"audio",
        headers={
            "Content-Type": "audio/wav",
            "X-Commentary-Consent": "true",
        },
    )
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    unsupported = client.post(
        "/api/commentary/transcribe?sport=football",
        content=b"audio",
        headers={
            "Content-Type": "application/octet-stream",
            "X-Commentary-Consent": "true",
        },
    )

    assert denied.status_code == 403
    assert unavailable.status_code == 503
    assert unsupported.status_code == 415


def test_audio_transcription_forwards_consenting_upload_and_returns_transcript(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class FakeResponse:
        def __init__(self, body: dict[str, Any]) -> None:
            self.body = body

        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return self.body

    class FakeClient:
        chat_payload: dict[str, Any] | None = None

        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, url: str, **kwargs: Any) -> FakeResponse:
            if url.endswith("/audio/transcriptions"):
                assert kwargs["headers"] == {"Authorization": "Bearer test-key"}
                assert kwargs["files"]["file"][1] == b"permitted audio"
                return FakeResponse({"text": "The counter-press created a chance."})
            assert url.endswith("/chat/completions")
            self.chat_payload = kwargs["json"]
            return FakeResponse(
                {
                    "choices": [
                        {
                            "message": {
                                "content": (
                                    "A counter-press is an attempt to win the ball "
                                    "back immediately after losing it."
                                )
                            }
                        }
                    ]
                }
            )

    fake_client = FakeClient()
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(sports.httpx, "AsyncClient", lambda **_: fake_client)
    response = client.post(
        "/api/commentary/transcribe?sport=football&level=beginner",
        content=b"permitted audio",
        headers={
            "Content-Type": "audio/wav",
            "X-Commentary-Consent": "true",
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["transcript"] == "The counter-press created a chance."
    assert result["detected_terms"] == ["counter-press"]
    assert result["ai_mode"] == "Groq AI-generated commentary explanation"
    assert result["answer"].startswith("A counter-press is an attempt")
    assert result["audio_stored"] is False
    sent = json.loads(fake_client.chat_payload["messages"][1]["content"])
    assert sent["sport"] == "Football"
    assert sent["explanation_level"] == "beginner"
    assert sent["context"]["selected_text"] == result["transcript"]


def test_football_goal_events_rank_lead_change_and_late_equalizer(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_provider(
        _cache_key: str,
        _url: str,
        **_kwargs: Any,
    ) -> list[dict[str, object]]:
        assert _cache_key.startswith("openligadb:")
        assert _url.startswith("https://api.openligadb.de/")
        assert _kwargs["headers"]["User-Agent"].startswith("MatchMind/")
        return [
            {
                "matchID": 1,
                "team1": {"teamName": "Home"},
                "team2": {"teamName": "Away"},
                "matchResults": [],
                "goals": [
                    {"matchMinute": 30, "scoreTeam1": 1, "scoreTeam2": 0},
                    {"matchMinute": 87, "scoreTeam1": 1, "scoreTeam2": 1},
                ],
            }
        ]

    monkeypatch.setattr(sports, "_cached_json", fake_provider)
    response = client.get(
        "/api/sports/football/matches?league=bl1&season=2025&matchday=1"
    )

    assert response.status_code == 200
    match = response.json()["matches"][0]
    events = match["events"]
    assert match["score"] == [1, 1]
    assert [event["importance"] for event in events] == ["Major", "Critical"]
    assert all(event["attention_candidate"] for event in events)
    assert events[1]["reason"] == "A late goal has drawn the score level."


def test_inconsistent_football_score_does_not_create_attention_candidate() -> None:
    events = sports._football_goal_events(
        [{"matchMinute": 30, "scoreTeam1": 2, "scoreTeam2": 1}]
    )

    assert events[0]["importance"] == "Interesting"
    assert events[0]["attention_candidate"] is False
    assert "incomplete or inconsistent" in events[0]["reason"]


def test_unavailable_provider_routes_are_explicitly_disabled(
    client: TestClient,
) -> None:
    basketball = client.get("/api/sports/basketball/games?date=2025-01-01")
    formula1 = client.get("/api/sports/formula1/sessions?year=2024")

    assert basketball.status_code == 503
    assert "BALLDONTLIE_API_KEY" in basketball.json()["detail"]
    assert formula1.status_code == 403
    assert "permission" in formula1.json()["detail"]


def test_basketball_game_player_stats_are_returned_for_selected_game(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_stats(
        cache_key: str,
        url: str,
        params: dict[str, Any],
        api_key: str,
    ) -> dict[str, Any]:
        assert cache_key == "balldontlie:nba:stats:123"
        assert url.endswith("/nba/v1/stats")
        assert params == {"game_ids[]": 123, "per_page": 100}
        assert api_key == "test-key"
        return {
            "data": [
                {
                    "player": {"id": 9, "first_name": "A", "last_name": "Player"},
                    "team": {"abbreviation": "AAA"},
                    "pts": 20,
                    "reb": 5,
                    "ast": 7,
                    "min": "30:00",
                }
            ],
            "meta": {},
        }

    monkeypatch.setenv("BALLDONTLIE_API_KEY", "test-key")
    monkeypatch.setattr(sports, "_basketball_json", fake_stats)
    response = client.get("/api/sports/basketball/games/123/player-stats")

    assert response.status_code == 200
    result = response.json()
    assert result["stats"][0]["pts"] == 20
    assert result["stats"][0]["player"]["last_name"] == "Player"
    assert "eligible BALLDONTLIE plan" in result["notice"]


def test_cricket_momentum_is_explicitly_exploratory(
    client: TestClient,
) -> None:
    response = client.get("/api/analytics/momentum")

    assert response.status_code == 200
    result = response.json()
    assert result["sport"] == "cricket"
    assert result["simulated"] is True
    assert max(item["over"] for item in result["recent_overs"]) == 15
    assert "never sufficient to trigger an alert" in result["model_note"]
    assert "unusual_overs" in result
