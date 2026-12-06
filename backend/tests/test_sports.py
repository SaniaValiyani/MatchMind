from __future__ import annotations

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
    assert {item["term"] for item in commentary.json()["explanations"]} == {"raid", "bonus line"}


def test_commentary_explainer_uses_curated_level_definitions(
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
    assert result["explanations"][0]["explanation"].startswith("Trying to win the ball back")
    assert result["source"] == "Curated MatchMind sport glossary"
    assert result["ai_warning"].startswith("Groq is not configured")


def test_automatic_commentary_glossary_skips_groq_selection(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def unexpected_ai_call(*_: object, **__: object) -> None:
        raise AssertionError("Automatic live commentary must not call Groq.")

    monkeypatch.setattr(sports, "choose_evidence", unexpected_ai_call)
    response = client.post(
        "/api/commentary/explain",
        json={
            "sport": "cricket",
            "text": "The batter finds the boundary in the over.",
            "level": "beginner",
            "use_ai": False,
        },
    )

    assert response.status_code == 200
    result = response.json()
    assert result["detected_terms"] == ["boundary", "over"]
    assert len(result["explanations"]) == 2
    assert result["ai_warning"] is None


def test_commentary_explainer_rejects_unknown_sports(client: TestClient) -> None:
    response = client.post(
        "/api/commentary/explain",
        json={"sport": "rugby", "text": "pass"},
    )

    assert response.status_code == 404


def test_sport_assistant_answers_only_from_matched_verified_evidence(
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
    assert result["evidence"][0]["definition"] in result["answer"]
    assert result["match_context_available"] is False
    assert result["mode"] == "verified sport glossary response"
    assert unsupported.status_code == 200
    assert unsupported.json()["evidence"] == []
    assert "No match-specific data" in unsupported.json()["answer"]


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
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, str]:
            return {"text": "The counter-press created a chance."}

    class FakeClient:
        async def __aenter__(self) -> "FakeClient":
            return self

        async def __aexit__(self, *_: object) -> None:
            return None

        async def post(self, url: str, **kwargs: Any) -> FakeResponse:
            assert url.endswith("/audio/transcriptions")
            assert kwargs["headers"] == {"Authorization": "Bearer test-key"}
            assert kwargs["files"]["file"][1] == b"permitted audio"
            return FakeResponse()

    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setattr(sports.httpx, "AsyncClient", lambda **_: FakeClient())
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
    assert result["audio_stored"] is False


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
