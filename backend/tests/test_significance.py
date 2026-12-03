from app.significance import classify


def test_critical_wicket_uses_chase_context() -> None:
    result = classify(
        {
            "ball": 105,
            "legal_balls": 105,
            "total": 145,
            "wickets": 6,
            "wicket": True,
            "runs": 0,
            "event_type": "wicket",
            "batter": "Demo batter",
        }
    )

    assert result["level"] == "Critical"
    assert result["notify"] is True
    assert "pressure" in result["reason"]


def test_routine_delivery_does_not_send_an_alert() -> None:
    result = classify(
        {
            "ball": 50,
            "total": 70,
            "wickets": 2,
            "wicket": False,
            "runs": 1,
            "event_type": "run",
            "legal_balls": 50,
        }
    )

    assert result["level"] == "Routine"
    assert result["notify"] is False


def test_end_of_innings_is_a_critical_match_moment() -> None:
    result = classify(
        {
            "ball": 140,
            "legal_balls": 120,
            "total": 184,
            "wickets": 7,
            "wicket": False,
            "runs": 6,
            "event_type": "six",
            "batter": "Demo batter",
        }
    )

    assert result["level"] == "Critical"
    assert result["notify"] is True
    assert "innings ends" in result["reason"]
