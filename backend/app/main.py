from __future__ import annotations

import asyncio
import os
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.ai import select_match_facts
from app.data import DELIVERIES, MATCH, make_players
from app.player_analysis import router as player_analysis_router
from app.schemas import AssistantRequest, CatchupRequest, SimulationControl
from app.significance import classify
from app.sports import router as sports_router
from app.store import get_runtime, initialize, read_delivery, read_deliveries, reset, set_runtime
from app.strategy import tactical_read

@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize()
    yield


app = FastAPI(
    title="MatchMind API",
    description="A simulated, attention-aware cricket companion. Not a real-time sports feed.",
    version="1.0.0",
    lifespan=lifespan,
)
app.include_router(player_analysis_router)
app.include_router(sports_router)
CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("MATCHMIND_CORS_ORIGINS", "").split(",")
    if origin.strip()
]
_live_clients: list[WebSocket] = []
_live_driver: WebSocket | None = None
_LIVE_STEP_SECONDS = 8.0
_LIVE_HEARTBEAT_SECONDS = 2.0
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _discard_live_client(websocket: WebSocket) -> None:
    global _live_driver
    try:
        _live_clients.remove(websocket)
    except ValueError:
        pass
    if _live_driver is websocket:
        _live_driver = None


async def _send_live_heartbeat(websocket: WebSocket) -> bool:
    try:
        await websocket.send_json({"type": "heartbeat"})
    except (WebSocketDisconnect, RuntimeError):
        _discard_live_client(websocket)
        return False
    return True


async def _broadcast_live_update(payload: dict[str, Any]) -> None:
    for client in tuple(_live_clients):
        try:
            await client.send_json(payload)
        except (WebSocketDisconnect, RuntimeError):
            _discard_live_client(client)


def build_match() -> dict[str, Any]:
    runtime = get_runtime()
    delivery = read_delivery(runtime["current_ball"])
    if delivery is None:
        raise HTTPException(status_code=500, detail="Simulation data is unavailable.")
    balls_bowled = delivery["legal_balls"]
    score = delivery["total"]
    wickets = delivery["wickets"]
    deliveries = read_deliveries()
    last_wicket = next((item for item in reversed(deliveries) if item["wicket"]), None)
    partnership_runs = score - (last_wicket["total"] if last_wicket else 0)
    if delivery["wicket"]:
        partnership_runs = 0
    balls_left = MATCH["overs_limit"] * 6 - balls_bowled
    runs_needed = max(0, MATCH["target"] - score)
    overs = f"{balls_bowled // 6}.{balls_bowled % 6}"
    completed = balls_left == 0 or wickets >= 10 or runs_needed == 0
    state = {
        **MATCH,
        "status": "REPLAY COMPLETE" if completed else MATCH["status"],
        "score": score,
        "wickets": wickets,
        "partnership_runs": partnership_runs,
        "overs": overs,
        "balls_bowled": balls_bowled,
        "balls_left": balls_left,
        "runs_needed": runs_needed,
        "required_rate": round(runs_needed * 6 / balls_left, 2) if balls_left else 0,
        "current_run_rate": round(score * 6 / balls_bowled, 2) if balls_bowled else 0,
        "paused": bool(runtime["paused"]),
        "completed": completed,
        "data_notice": "Simulated historical replay of Cricsheet match 1473511; not live cricket coverage.",
    }
    state["strategy"] = tactical_read(state)
    state["delivery_number"] = runtime["current_ball"]
    return state


def build_event(delivery: dict[str, Any], previous: dict[str, Any] | None = None) -> dict[str, Any]:
    history = [item for item in read_deliveries() if item["ball"] <= delivery["ball"]]
    last_wicket = next(
        (item for item in reversed(history[:-1]) if item["wicket"]),
        None,
    )
    partnership_runs = delivery["total"] - (last_wicket["total"] if last_wicket else 0)
    if delivery["wicket"]:
        partnership_runs = 0
    previous_context = previous
    if previous_context is not None:
        previous_history = [item for item in history if item["ball"] < delivery["ball"]]
        previous_wicket = next(
            (item for item in reversed(previous_history) if item["wicket"]),
            None,
        )
        previous_context = {
            **previous_context,
            "partnership_runs": previous_context["total"] - (
                previous_wicket["total"] if previous_wicket else 0
            ),
        }
    attention = classify(delivery, previous_context, partnership_runs)
    strategy = tactical_read(
        {
            "batting_team": MATCH["batting_team"],
            "runs_needed": max(0, MATCH["target"] - delivery["total"]),
            "balls_left": max(0, MATCH["overs_limit"] * 6 - delivery["legal_balls"]),
            "required_rate": (
                max(0, MATCH["target"] - delivery["total"]) * 6
                / max(1, MATCH["overs_limit"] * 6 - delivery["legal_balls"])
            ),
            "wickets": delivery["wickets"],
        }
    )
    previous_strategy = None
    if previous_context is not None:
        previous_balls_left = max(
            0, MATCH["overs_limit"] * 6 - previous_context["legal_balls"]
        )
        previous_needed = max(0, MATCH["target"] - previous_context["total"])
        previous_strategy = tactical_read(
            {
                "batting_team": MATCH["batting_team"],
                "runs_needed": previous_needed,
                "balls_left": previous_balls_left,
                "required_rate": previous_needed * 6 / max(1, previous_balls_left),
                "wickets": previous_context["wickets"],
            }
        )
    strategy["notify"] = bool(
        strategy["high_pressure"]
        and previous_strategy
        and not previous_strategy["high_pressure"]
    )
    if strategy["notify"] and not attention["notify"]:
        attention.update(
            {
                "level": "Major",
                "level_rank": 2,
                "notify": True,
                "reason": "The chase has entered a high-pressure phase. "
                + strategy["notification_summary"],
            }
        )
    return {
        **delivery,
        "over_label": delivery["over_label"],
        "partnership_runs": partnership_runs,
        "attention": attention,
        "strategy": strategy,
    }


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "MatchMind API"}


@app.get("/api/match")
def match() -> dict[str, Any]:
    return build_match()


@app.get("/api/events")
def events(limit: int = 30) -> dict[str, Any]:
    if limit < 1 or limit > 120:
        raise HTTPException(status_code=422, detail="limit must be between 1 and 120.")
    deliveries = read_deliveries(limit)
    previous_by_ball = {d["ball"]: d for d in deliveries}
    return {
        "events": [
            build_event(delivery, previous_by_ball.get(delivery["ball"] - 1))
            for delivery in reversed(deliveries)
        ],
        "simulated": True,
    }


@app.get("/api/players")
def players() -> dict[str, Any]:
    runtime = get_runtime()
    player_data = make_players(DELIVERIES, runtime["current_ball"])
    return {
        "players": sorted(player_data, key=lambda player: player["fantasy_points"], reverse=True),
        "scoring": {
            "run": 1,
            "four_bonus": 4,
            "six_bonus": 2,
            "fifty_bonus": 10,
            "note": "Transparent prototype batting-only estimate; platform scoring may differ.",
        },
    }


@app.get("/api/ai/status")
def ai_status() -> dict[str, Any]:
    enabled = os.getenv("MATCHMIND_OLLAMA_ENABLED", "").lower() == "true"
    groq_enabled = bool(os.getenv("GROQ_API_KEY"))
    return {
        "ollama_enabled": enabled,
        "model": os.getenv("MATCHMIND_OLLAMA_MODEL", "qwen3:4b"),
        "groq_enabled": groq_enabled,
        "groq_model": os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
        "whisper_configured": groq_enabled,
        "whisper_model": os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3-turbo"),
        "basketball_configured": bool(os.getenv("BALLDONTLIE_API_KEY")),
        "openf1_enabled": os.getenv("MATCHMIND_OPENF1_USE_APPROVED", "").lower() == "true",
        "mode": (
            "Groq verified fact selection"
            if groq_enabled
            else "local fact selection"
            if enabled
            else "verified deterministic responses"
        ),
        "note": "Models can select only server-generated verified facts or insights; they cannot supply scores, statistics, or event claims.",
    }


@app.post("/api/simulation/control")
def simulation_control(control: SimulationControl) -> dict[str, Any]:
    set_runtime(paused=control.paused)
    return build_match()


@app.post("/api/simulation/step")
def simulation_step() -> dict[str, Any]:
    runtime = get_runtime()
    if runtime["paused"]:
        raise HTTPException(status_code=409, detail="Resume the simulation before advancing.")
    if build_match()["completed"] or runtime["current_ball"] >= len(DELIVERIES):
        raise HTTPException(status_code=409, detail="The simulated innings is complete.")
    old_ball = read_delivery(runtime["current_ball"])
    new_index = runtime["current_ball"] + 1
    set_runtime(current_ball=new_index)
    new_delivery = read_delivery(new_index)
    if new_delivery is None:
        raise HTTPException(status_code=500, detail="Could not read the next simulated delivery.")
    return {"match": build_match(), "event": build_event(new_delivery, old_ball)}


@app.post("/api/simulation/reset")
def simulation_reset() -> dict[str, Any]:
    reset()
    return build_match()


@app.post("/api/catchup")
async def catchup(request: CatchupRequest) -> dict[str, Any]:
    if request.from_over >= request.to_over:
        raise HTTPException(status_code=422, detail="to_over must be greater than from_over.")
    current_ball = get_runtime()["current_ball"]
    deliveries = [
        delivery for delivery in read_deliveries()
        if request.from_over <= delivery["over"] < request.to_over
        and delivery["ball"] <= current_ball
    ]
    if not deliveries:
        raise HTTPException(status_code=404, detail="No simulated deliveries are available in that period yet.")
    start_score = deliveries[0]["total"] - deliveries[0]["runs"]
    end = deliveries[-1]
    runs = end["total"] - start_score
    wickets = sum(int(delivery["wicket"]) for delivery in deliveries)
    boundaries = sum(delivery["event_type"] in {"four", "six"} for delivery in deliveries)
    critical = [
        build_event(delivery)["attention"]["reason"]
        for delivery in deliveries
        if classify(delivery)["level"] in {"Major", "Critical"}
    ]
    headline = (
        f"{MATCH['batting_team']} scored {runs} runs and lost {wickets} wicket(s) "
        f"across overs {request.from_over + 1}–{request.to_over}."
    )
    if end["total"] >= MATCH["target"]:
        change = f"They reached the target of {MATCH['target']}."
    else:
        balls_left = max(0, MATCH["overs_limit"] * 6 - end["legal_balls"])
        needed = MATCH["target"] - end["total"]
        change = f"The chase moved to {end['total']}/{end['wickets']}; {needed} runs were needed from {balls_left} balls at the end of this period."
    summary_facts = {
        "period_change": headline,
        "match_situation": change,
    }
    if critical:
        summary_facts["key_moment"] = critical[0]
    ai_summary = " ".join(summary_facts.values())
    ai_mode = "verified data summary"
    ai_warning = None
    try:
        selected_fact_ids, selected_mode, ai_warning = await select_match_facts(
            f"Choose the most useful verified facts to explain overs "
            f"{request.from_over + 1} through {request.to_over}.",
            summary_facts,
        )
        if selected_fact_ids:
            ai_summary = " ".join(summary_facts[fact_id] for fact_id in selected_fact_ids)
            ai_mode = selected_mode
    except (httpx.HTTPError, ValueError, KeyError) as error:
        ai_warning = f"Local AI unavailable; verified summary shown instead ({type(error).__name__})."
    return {
        "from_over": request.from_over,
        "to_over": request.to_over,
        "headline": headline,
        "situation_change": change,
        "key_moments": critical[:5],
        "ai_summary": ai_summary,
        "ai_mode": ai_mode,
        "ai_warning": ai_warning,
        "boundaries": boundaries,
        "verified_facts": {
            "runs_in_period": runs,
            "wickets_in_period": wickets,
            "deliveries": len(deliveries),
            "score_at_end": end["total"],
            "wickets_at_end": end["wickets"],
        },
        "simulated": True,
    }


@app.post("/api/assistant")
async def assistant(request: AssistantRequest) -> dict[str, Any]:
    state = build_match()
    query = request.question.lower()
    if any(word in query for word in ("target", "need", "required", "win", "chase")):
        answer = (
            f"{state['batting_team']} need {state['runs_needed']} runs from "
            f"{state['balls_left']} balls to reach {state['target']}. "
            f"The required rate is {state['required_rate']:.2f} runs per over; "
            f"the current score is {state['score']}/{state['wickets']} after {state['overs']} overs."
        )
    elif any(word in query for word in ("who", "player", "batter", "scoring")):
        top = make_players(DELIVERIES, state["balls_bowled"])
        top = sorted(top, key=lambda player: player["runs"], reverse=True)[:3]
        names = ", ".join(
            f"{player['name']} ({player['runs']} off {player['balls']})" for player in top
        ) or "No batter has faced a ball yet"
        answer = f"Top run-scorers in this simulated innings: {names}. These figures are calculated from the recorded demo deliveries."
    elif "wicket" in query or "out" in query:
        wicket_events = [
            delivery for delivery in read_deliveries()
            if delivery["wicket"]
        ]
        latest = wicket_events[-1] if wicket_events else None
        answer = (
            f"{state['batting_team']} have lost {state['wickets']} wickets. "
            + (
                f"The latest recorded wicket was {latest['batter']} at over "
                f"{latest['over']}.{latest['ball_in_over']}."
                if latest else "No wickets have fallen in the recorded feed."
            )
        )
    elif "partnership" in query or "stand" in query:
        answer = (
            f"The current stand is {state['partnership_runs']} runs since the last wicket. "
            f"{state['batting_team']} are {state['score']}/{state['wickets']} "
            f"and need {state['runs_needed']} from {state['balls_left']} balls."
        )
    else:
        answer = (
            f"At {state['overs']} overs, {state['batting_team']} are "
            f"{state['score']}/{state['wickets']} in a simulated chase of {state['target']}. "
            f"They need {state['runs_needed']} from {state['balls_left']} balls. "
            "Ask about the chase, the latest wickets, or leading batters for a data-grounded answer."
        )
    facts = {
        "score": f"{state['score']}/{state['wickets']}",
        "overs": state["overs"],
        "target": state["target"],
        "runs_needed": state["runs_needed"],
        "balls_left": state["balls_left"],
        "required_rate": state["required_rate"],
        "partnership_runs": state["partnership_runs"],
    }
    selected_fact_ids = None
    ai_mode = "verified deterministic response"
    ai_warning = None
    try:
        selected_fact_ids, ai_mode, ai_warning = await select_match_facts(
            request.question,
            facts,
        )
    except (httpx.HTTPError, ValueError, KeyError) as error:
        ai_warning = f"Local AI unavailable; verified response shown instead ({type(error).__name__})."
    return {
        "answer": answer,
        "mode": ai_mode,
        "facts": facts,
        "selected_fact_ids": selected_fact_ids,
        "ai_warning": ai_warning,
        "simulated": True,
    }


@app.websocket("/ws/live")
async def live_updates(websocket: WebSocket) -> None:
    global _live_driver
    origin = websocket.headers.get("origin")
    if (
        origin
        and CORS_ORIGINS
        and "*" not in CORS_ORIGINS
        and origin.rstrip("/") not in CORS_ORIGINS
    ):
        await websocket.close(code=1008, reason="Origin is not allowed.")
        return
    await websocket.accept()
    _live_clients.append(websocket)
    if _live_driver is None:
        _live_driver = websocket
    last_state: tuple[int, bool] | None = None
    try:
        await websocket.send_json({"type": "snapshot", "match": build_match()})
        while True:
            if websocket not in _live_clients:
                break
            if _live_driver is not websocket:
                await asyncio.sleep(_LIVE_HEARTBEAT_SECONDS)
                if not await _send_live_heartbeat(websocket):
                    break
                continue

            runtime = get_runtime()
            current_match = build_match()
            state = (runtime["current_ball"], bool(runtime["paused"]))
            if state != last_state:
                await _broadcast_live_update({"type": "snapshot", "match": current_match})
                last_state = state

            if runtime["paused"] or current_match["completed"]:
                await asyncio.sleep(_LIVE_HEARTBEAT_SECONDS)
                if not await _send_live_heartbeat(websocket):
                    break
                continue

            heartbeat_count = max(1, int(_LIVE_STEP_SECONDS / _LIVE_HEARTBEAT_SECONDS))
            for _ in range(heartbeat_count):
                await asyncio.sleep(_LIVE_HEARTBEAT_SECONDS)
                if not await _send_live_heartbeat(websocket):
                    break
            if websocket not in _live_clients:
                break

            runtime = get_runtime()
            current_match = build_match()
            if (
                runtime["paused"]
                or current_match["completed"]
                or runtime["current_ball"] >= len(DELIVERIES)
            ):
                continue
            previous = read_delivery(runtime["current_ball"])
            next_ball = runtime["current_ball"] + 1
            set_runtime(current_ball=next_ball)
            delivery = read_delivery(next_ball)
            if delivery is not None:
                await _broadcast_live_update(
                    {
                        "type": "delivery",
                        "match": build_match(),
                        "event": build_event(delivery, previous),
                    }
                )
                last_state = (next_ball, bool(runtime["paused"]))
    except WebSocketDisconnect:
        pass
    finally:
        _discard_live_client(websocket)
