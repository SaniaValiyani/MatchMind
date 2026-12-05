from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import ai
from app.data import DELIVERIES, make_players
from app.store import get_runtime


router = APIRouter(prefix="/api/players", tags=["players"])
SMALL_SAMPLE_BALLS = 10


class ComparePlayersRequest(BaseModel):
    player_a: str = Field(min_length=1, max_length=100)
    player_b: str = Field(min_length=1, max_length=100)
    question: str = Field(
        default="Compare their batting contributions and explain the main differences.",
        min_length=2,
        max_length=300,
    )


def _player_facts(player: dict[str, Any]) -> dict[str, Any]:
    boundary_runs = player["fours"] * 4 + player["sixes"] * 6
    runs = player["runs"]
    return {
        "name": player["name"],
        "runs": runs,
        "balls": player["balls"],
        "strike_rate": player["strike_rate"],
        "fours": player["fours"],
        "sixes": player["sixes"],
        "boundary_runs": boundary_runs,
        "boundary_share_percent": round(boundary_runs * 100 / runs, 1) if runs else 0,
        "dismissed": player["dismissed"],
        "sample_note": (
            "Small sample: fewer than 10 balls faced; avoid treating this as sustained form."
            if player["balls"] < SMALL_SAMPLE_BALLS
            else None
        ),
    }


def _insights(first: dict[str, Any], second: dict[str, Any]) -> list[dict[str, str]]:
    a = _player_facts(first)
    b = _player_facts(second)
    insights: list[dict[str, str]] = []
    for metric, label in (
        ("runs", "runs scored"),
        ("strike_rate", "strike rate"),
        ("boundary_share_percent", "share of runs from boundaries"),
        ("balls", "balls faced"),
    ):
        left, right = a[metric], b[metric]
        if left != right:
            higher, lower = (a, b) if left > right else (b, a)
            insights.append(
                {
                    "id": f"higher_{metric}",
                    "text": (
                        f"{higher['name']} has the higher {label} "
                        f"({higher[metric]} vs {lower[metric]})."
                    ),
                }
            )
        else:
            insights.append(
                {
                    "id": f"tied_{metric}",
                    "text": f"Both players are level on {label} ({left}).",
                }
            )
    for facts in (a, b):
        if facts["sample_note"]:
            insights.append(
                {
                    "id": f"small_sample_{'a' if facts['name'] == a['name'] else 'b'}",
                    "text": f"{facts['name']}: {facts['sample_note']}",
                }
            )
    return insights


@router.get("/analysis")
def player_analysis() -> dict[str, Any]:
    players = make_players(DELIVERIES, get_runtime()["current_ball"])
    return {
        "players": [_player_facts(player) for player in players],
        "metric_definitions": {
            "strike_rate": "Runs scored per 100 balls faced in this innings.",
            "boundary_share_percent": "Percentage of the batter's runs scored in fours or sixes.",
            "sample_note": (
                "Fewer than 10 balls is flagged as a small sample. This is a caution, "
                "not a league-average performance grade."
            ),
        },
        "basis": "Recorded deliveries from the labelled historical replay; not live data.",
    }


@router.post("/compare")
async def compare_players(request: ComparePlayersRequest) -> dict[str, Any]:
    players = make_players(DELIVERIES, get_runtime()["current_ball"])
    by_name = {player["name"]: player for player in players}
    if request.player_a == request.player_b:
        raise HTTPException(status_code=422, detail="Choose two different players.")
    if request.player_a not in by_name or request.player_b not in by_name:
        raise HTTPException(
            status_code=404,
            detail="Both players must have faced a ball in the current replay.",
        )

    player_a = _player_facts(by_name[request.player_a])
    player_b = _player_facts(by_name[request.player_b])
    insights = _insights(by_name[request.player_a], by_name[request.player_b])
    selected_ids, ai_warning = await ai.choose_evidence(request.question, insights)
    if selected_ids:
        selected = [insight for insight in insights if insight["id"] in selected_ids]
        mode = "Groq-selected verified insights"
    else:
        selected = insights
        mode = "verified deterministic comparison"
        if selected_ids == []:
            ai_warning = "Groq selected no insight IDs; showing all verified insights."
    return {
        "players": [player_a, player_b],
        "insights": selected,
        "all_verified_insights": insights,
        "mode": mode,
        "ai_warning": ai_warning,
        "basis": "Recorded deliveries from the labelled historical replay; not live data.",
    }
