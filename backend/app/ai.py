from __future__ import annotations

import json
import os
from typing import Any

import httpx


DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b"
AI_UNAVAILABLE_MESSAGE = "AI response unavailable. Check the Groq configuration and try again."


async def generate_groq_answer(
    question: str,
    context: dict[str, Any],
    *,
    sport: str,
    explanation_level: str | None,
    system_prompt: str,
    success_mode: str,
) -> tuple[str, str, str | None]:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return (
            AI_UNAVAILABLE_MESSAGE,
            "Groq unavailable",
            "GROQ_API_KEY is not configured.",
        )

    try:
        user_content = json.dumps(
            {
                "question": question,
                "sport": sport,
                "explanation_level": explanation_level,
                "context": context,
            },
            ensure_ascii=True,
        )
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL),
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.3,
                    "max_tokens": 500,
                },
            )
            response.raise_for_status()
        answer = response.json()["choices"][0]["message"]["content"]

        if not isinstance(answer, str) or not answer.strip() or len(answer) > 2000:
            raise ValueError("The AI provider returned an invalid answer.")
        return answer.strip(), success_mode, None
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as error:
        return (
            AI_UNAVAILABLE_MESSAGE,
            "Groq unavailable",
            "Groq could not generate an answer "
            f"({type(error).__name__}).",
        )
