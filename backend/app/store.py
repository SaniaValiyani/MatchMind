from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from app.data import DELIVERIES, MATCH, START_CURSOR


def _database_path() -> Path:
    configured = os.getenv("MATCHMIND_DB_PATH")
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parents[1] / "data" / "matchmind.db"


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    path = _database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize() -> None:
    with connect() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS deliveries (
                ball INTEGER PRIMARY KEY,
                over_number INTEGER NOT NULL,
                ball_in_over INTEGER NOT NULL,
                runs INTEGER NOT NULL,
                wicket INTEGER NOT NULL,
                batter TEXT NOT NULL,
                batter_runs INTEGER NOT NULL DEFAULT 0,
                player_out TEXT,
                bowler TEXT NOT NULL,
                legal INTEGER NOT NULL DEFAULT 1,
                faced_ball INTEGER NOT NULL DEFAULT 1,
                legal_balls INTEGER NOT NULL DEFAULT 0,
                over_label TEXT NOT NULL DEFAULT '',
                total INTEGER NOT NULL,
                wickets INTEGER NOT NULL,
                event_type TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS runtime (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                current_ball INTEGER NOT NULL,
                paused INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS metadata (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        columns = {
            row["name"] for row in connection.execute("PRAGMA table_info(deliveries)")
        }
        additions = {
            "batter_runs": "INTEGER NOT NULL DEFAULT 0",
            "player_out": "TEXT",
            "legal": "INTEGER NOT NULL DEFAULT 1",
            "faced_ball": "INTEGER NOT NULL DEFAULT 1",
            "legal_balls": "INTEGER NOT NULL DEFAULT 0",
            "over_label": "TEXT NOT NULL DEFAULT ''",
        }
        for column, definition in additions.items():
            if column not in columns:
                connection.execute(f"ALTER TABLE deliveries ADD COLUMN {column} {definition}")

        fixture_id = connection.execute(
            "SELECT value FROM metadata WHERE key = 'fixture_id'"
        ).fetchone()
        if fixture_id is None or fixture_id["value"] != MATCH["id"]:
            connection.execute("DELETE FROM deliveries")
            connection.executemany(
                """
                INSERT INTO deliveries
                (ball, over_number, ball_in_over, runs, wicket, batter, batter_runs, player_out,
                 bowler, legal, faced_ball, legal_balls, over_label, total, wickets, event_type)
                VALUES (:ball, :over, :ball_in_over, :runs, :wicket, :batter, :batter_runs, :player_out,
                 :bowler, :legal, :faced_ball, :legal_balls, :over_label, :total, :wickets, :event_type)
                """,
                [
                    {
                        **delivery,
                        "wicket": int(delivery["wicket"]),
                        "legal": int(delivery["legal"]),
                        "faced_ball": int(delivery["faced_ball"]),
                    }
                    for delivery in DELIVERIES
                ],
            )
            connection.execute(
                "INSERT OR REPLACE INTO metadata (key, value) VALUES ('fixture_id', ?)",
                (MATCH["id"],),
            )
            connection.execute(
                "INSERT OR REPLACE INTO runtime (id, current_ball, paused) VALUES (1, ?, 0)",
                (START_CURSOR,),
            )
        else:
            connection.execute(
                "INSERT OR IGNORE INTO runtime (id, current_ball, paused) VALUES (1, ?, 0)",
                (START_CURSOR,),
            )


def get_runtime() -> dict[str, int]:
    with connect() as connection:
        row = connection.execute("SELECT current_ball, paused FROM runtime WHERE id = 1").fetchone()
    return dict(row)


def set_runtime(current_ball: int | None = None, paused: bool | None = None) -> dict[str, int]:
    runtime = get_runtime()
    if current_ball is not None:
        runtime["current_ball"] = current_ball
    if paused is not None:
        runtime["paused"] = int(paused)
    with connect() as connection:
        connection.execute(
            "UPDATE runtime SET current_ball = ?, paused = ? WHERE id = 1",
            (runtime["current_ball"], runtime["paused"]),
        )
    return runtime


def read_deliveries(limit: int | None = None) -> list[dict[str, Any]]:
    with connect() as connection:
        query = "SELECT * FROM deliveries WHERE ball <= ? ORDER BY ball"
        values: list[Any] = [get_runtime()["current_ball"]]
        if limit is not None:
            query = "SELECT * FROM (SELECT * FROM deliveries WHERE ball <= ? ORDER BY ball DESC LIMIT ?) ORDER BY ball"
            values.append(limit)
        rows = connection.execute(query, values).fetchall()
    deliveries = [dict(row) for row in rows]
    for delivery in deliveries:
        delivery["over"] = delivery.pop("over_number")
        delivery["wicket"] = bool(delivery["wicket"])
        delivery["legal"] = bool(delivery["legal"])
        delivery["faced_ball"] = bool(delivery["faced_ball"])
        if not delivery["over_label"]:
            delivery["over_label"] = f"{delivery['over']}.{delivery['ball_in_over']}"
    return deliveries


def read_delivery(ball: int) -> dict[str, Any] | None:
    with connect() as connection:
        row = connection.execute("SELECT * FROM deliveries WHERE ball = ?", (ball,)).fetchone()
    if row is None:
        return None
    delivery = dict(row)
    delivery["over"] = delivery.pop("over_number")
    delivery["wicket"] = bool(delivery["wicket"])
    delivery["legal"] = bool(delivery["legal"])
    delivery["faced_ball"] = bool(delivery["faced_ball"])
    if not delivery["over_label"]:
        delivery["over_label"] = f"{delivery['over']}.{delivery['ball_in_over']}"
    return delivery


def reset() -> None:
    with connect() as connection:
        connection.execute("UPDATE runtime SET current_ball = ?, paused = 0 WHERE id = 1", (START_CURSOR,))


def state_snapshot() -> str:
    runtime = get_runtime()
    current = read_delivery(runtime["current_ball"])
    return json.dumps({"runtime": runtime, "current": current})
