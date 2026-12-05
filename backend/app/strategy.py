from __future__ import annotations

from typing import Any


def tactical_read(state: dict[str, Any]) -> dict[str, Any]:
    runs_needed = state["runs_needed"]
    balls_left = state["balls_left"]
    required_rate = state["required_rate"]
    wickets = state["wickets"]
    high_pressure = balls_left <= 24 and required_rate >= 12

    if high_pressure:
        title = "Protect the rope, keep the ring active"
        explanation = (
            f"{state['batting_team']} need {runs_needed} from {balls_left} balls. "
            "One possible response is a boundary rider in the batter's strongest scoring arc "
            "while keeping an inner-ring fielder to make easy singles harder."
        )
    elif wickets >= 6:
        title = "Keep pressure on the incoming batter"
        explanation = (
            f"With {wickets} wickets down, a captain could keep catching options close "
            "while retaining cover for the batter's most productive boundary area."
        )
    else:
        title = "Make low-risk singles harder"
        explanation = (
            "An active inner ring can make easy singles less available, while a boundary "
            "fielder can protect the batter's most productive scoring area."
        )

    return {
        "title": title,
        "explanation": explanation,
        "spin_lens": (
            "Against spin, a captain may guard the sweep side and keep a ring fielder "
            "ready for a push single."
        ),
        "pace_lens": (
            "Against pace, fine leg and third man can be adjusted for ramps, edges, "
            "the batter's habits, and the shorter boundary."
        ),
        "notification_summary": (
            f"Tactical idea: protect a boundary while keeping singles difficult. "
            f"The required rate is {required_rate:.1f} per over."
        ),
        "high_pressure": high_pressure,
        "notice": (
            "Illustrative suggestion only. Cricsheet records deliveries, not bowling style "
            "or field placements; this is not a report of a captain changing the field."
        ),
    }
