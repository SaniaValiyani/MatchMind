from __future__ import annotations

from typing import Any

from app.data import MATCH


LEVELS = {"Routine": 0, "Interesting": 1, "Major": 2, "Critical": 3}


def classify(
    delivery: dict[str, Any],
    previous: dict[str, Any] | None = None,
    partnership_runs: int = 0,
) -> dict[str, Any]:
    score = delivery["total"]
    wickets = delivery["wickets"]
    balls_left = max(0, MATCH["overs_limit"] * 6 - delivery["legal_balls"])
    runs_needed = max(0, MATCH["target"] - score)
    required_rate = runs_needed * 6 / balls_left if balls_left else 0
    event_type = delivery["event_type"]

    if runs_needed == 0:
        level, reason = "Critical", f"{MATCH['batting_team']} reach the target of {MATCH['target']}."
    elif balls_left == 0 or wickets >= 10:
        level, reason = "Critical", f"The innings ends with {runs_needed} runs still needed."
    elif delivery["wicket"] and (wickets >= 5 or balls_left <= 18 or required_rate >= 12):
        level, reason = "Critical", f"{delivery['batter']} is out with the chase under pressure: {runs_needed} needed from {balls_left} balls."
    elif event_type == "six" and (required_rate >= 10 or balls_left <= 30):
        level, reason = "Major", f"A six shifts the chase: {runs_needed} still needed from {balls_left} balls."
    elif delivery["wicket"]:
        level, reason = "Major", f"A wicket changes the chase; {wickets} down and {runs_needed} runs still needed."
    elif event_type == "six":
        level, reason = "Major", f"A six brings the target closer; {runs_needed} runs remain."
    elif event_type == "four" and required_rate >= 10:
        level, reason = "Interesting", f"A boundary helps ease the required rate, now {required_rate:.1f} per over."
    elif previous and any(previous["total"] < milestone <= score for milestone in (50, 100, 150)):
        milestone = max(value for value in (50, 100, 150) if previous["total"] < value <= score)
        level, reason = (
            "Interesting",
            f"{MATCH['batting_team']} pass {milestone}; {runs_needed} runs remain in the chase.",
        )
    elif previous and any(
        previous.get("partnership_runs", 0) < milestone <= partnership_runs
        for milestone in (50, 100)
    ):
        milestone = max(
            value for value in (50, 100)
            if previous.get("partnership_runs", 0) < value <= partnership_runs
        )
        level, reason = "Interesting", f"The current stand reaches {milestone} runs."
    else:
        level, reason = "Routine", f"{delivery['runs']} run(s). The chase needs {runs_needed} from {balls_left} balls."

    return {
        "level": level,
        "level_rank": LEVELS[level],
        "reason": reason,
        "notify": level in {"Major", "Critical"},
        "runs_needed": runs_needed,
        "balls_left": balls_left,
        "required_rate": round(required_rate, 2),
        "partnership_runs": partnership_runs,
    }
