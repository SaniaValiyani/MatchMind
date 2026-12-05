from __future__ import annotations

import json
from pathlib import Path
from typing import Any


_FIXTURE_PATH = Path(__file__).resolve().parents[1] / "data" / "1473511.json"
with _FIXTURE_PATH.open(encoding="utf-8") as fixture_file:
    CRICSHEET_MATCH = json.load(fixture_file)

_INFO = CRICSHEET_MATCH["info"]
_INNINGS = CRICSHEET_MATCH["innings"]
_FIRST_INNINGS, _CHASE_INNINGS = _INNINGS[0], _INNINGS[1]
FIRST_INNINGS_SCORE = sum(
    delivery["runs"]["total"]
    for over in _FIRST_INNINGS["overs"]
    for delivery in over["deliveries"]
)
_OVERS_LIMIT = int(_INFO.get("overs", 20))

MATCH = {
    "id": "cricsheet-1473511",
    "title": f"IPL {_INFO['dates'][0][:4]} · Final · historical replay",
    "date": _INFO["dates"][0],
    "venue": _INFO.get("venue", "Cricket ground"),
    "status": "SIMULATED REPLAY",
    "innings": 2,
    "batting_team": _CHASE_INNINGS["team"],
    "bowling_team": _FIRST_INNINGS["team"],
    "first_innings_score": FIRST_INNINGS_SCORE,
    "target": FIRST_INNINGS_SCORE + 1,
    "overs_limit": _OVERS_LIMIT,
    "source": "Cricsheet match 1473511",
}

STARTING_LEGAL_BALLS = min(94, _OVERS_LIMIT * 6)


def build_deliveries() -> list[dict[str, Any]]:
    total = 0
    wickets = 0
    legal_balls = 0
    deliveries: list[dict[str, Any]] = []

    for over in _CHASE_INNINGS["overs"]:
        for source_delivery in over["deliveries"]:
            extras = source_delivery.get("extras", {})
            legal = "wides" not in extras and "noballs" not in extras
            legal_balls += int(legal)
            runs = source_delivery["runs"]["total"]
            batter_runs = source_delivery["runs"]["batter"]
            dismissals = source_delivery.get("wickets", [])
            total += runs
            wickets += len(dismissals)
            actual_delivery = source_delivery.get(
                "actual_delivery",
                f"{over['over']}.{legal_balls % 6 or 6}",
            )
            ball_in_over = int(actual_delivery.rsplit(".", 1)[-1])
            deliveries.append(
                {
                    "ball": len(deliveries) + 1,
                    "over": int(over["over"]),
                    "ball_in_over": ball_in_over,
                    "over_label": actual_delivery,
                    "runs": runs,
                    "batter_runs": batter_runs,
                    "wicket": bool(dismissals),
                    "player_out": dismissals[0]["player_out"] if dismissals else None,
                    "batter": source_delivery["batter"],
                    "bowler": source_delivery["bowler"],
                    "faced_ball": "wides" not in extras,
                    "legal": legal,
                    "legal_balls": legal_balls,
                    "total": total,
                    "wickets": wickets,
                    "event_type": (
                        "wicket" if dismissals else "six" if batter_runs == 6 else
                        "four" if batter_runs == 4 else "run"
                    ),
                }
            )
    return deliveries


DELIVERIES = build_deliveries()
START_CURSOR = next(
    (
        delivery["ball"]
        for delivery in DELIVERIES
        if delivery["legal_balls"] == STARTING_LEGAL_BALLS and delivery["legal"]
    ),
    DELIVERIES[-1]["ball"] if DELIVERIES else 0,
)

_BATTERS = {
    delivery["batter"]
    for delivery in DELIVERIES
}
_BOWLERS = {
    delivery["bowler"]
    for delivery in DELIVERIES
}
PLAYERS = [
    {
        "name": name,
        "team": MATCH["batting_team"],
        "role": "All-rounder" if name in _BATTERS and name in _BOWLERS
        else "Batter" if name in _BATTERS else "Bowler",
    }
    for name in _INFO["players"][MATCH["batting_team"]]
]


def make_players(deliveries: list[dict[str, Any]], current_ball: int) -> list[dict[str, Any]]:
    stats: dict[str, dict[str, Any]] = {
        player["name"]: {
            **player,
            "runs": 0,
            "balls": 0,
            "fours": 0,
            "sixes": 0,
            "dismissed": False,
        }
        for player in PLAYERS
    }
    for delivery in deliveries[:current_ball]:
        batter = stats[delivery["batter"]]
        batter["runs"] += delivery["batter_runs"]
        batter["balls"] += int(delivery["faced_ball"])
        batter["fours"] += int(delivery["batter_runs"] == 4)
        batter["sixes"] += int(delivery["batter_runs"] == 6)
        batter["dismissed"] = batter["dismissed"] or delivery["player_out"] == batter["name"]

    results = []
    for batter in stats.values():
        if not batter["balls"]:
            continue
        strike_rate = round(batter["runs"] * 100 / batter["balls"], 1)
        fantasy = batter["runs"] + batter["fours"] * 4 + batter["sixes"] * 2
        fantasy += 10 if batter["runs"] >= 50 else 0
        results.append(
            {
                **batter,
                "strike_rate": strike_rate,
                "fantasy_points": fantasy,
                "fantasy_note": "Illustrative batting points using prototype rules; not an official platform score.",
            }
        )
    return results
