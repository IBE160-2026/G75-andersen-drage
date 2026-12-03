"""Model access (AD-13, AD-14).

The provider, the OpenRouter model and the agent are built lazily, so the Proxy boots
without a key and never imports the OpenRouter modules until a live request needs them.
Note text goes only into the user message, as JSON data inside a fixed delimiter.
"""

import json
from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING, Any

from .config import MAX_OUTPUT_TOKENS, SIMPLER_MAX_OUTPUT_TOKENS, load_settings
from .schemas import Passage, SimplerDraft, SimplerItem, StudySetDraft

if TYPE_CHECKING:
    from pydantic_ai import Agent
    from pydantic_ai.models import Model

_PROMPTS = Path(__file__).resolve().parent / "prompts"
SYSTEM_PROMPT = (_PROMPTS / "system.md").read_text(encoding="utf-8").strip()
USER_INSTRUCTION = (_PROMPTS / "user.md").read_text(encoding="utf-8").strip()

DELIMITER_OPEN = "<note_passages>"
DELIMITER_CLOSE = "</note_passages>"

# Explain Simpler (Story 3.6): own prompts and delimiter; the same routing and escaping.
SIMPLER_SYSTEM_PROMPT = (_PROMPTS / "simpler-system.md").read_text(encoding="utf-8").strip()
SIMPLER_USER_INSTRUCTION = (_PROMPTS / "simpler-user.md").read_text(encoding="utf-8").strip()
SIMPLER_DELIMITER_OPEN = "<note_item>"
SIMPLER_DELIMITER_CLOSE = "</note_item>"

# OpenRouter provider routing (AD-13): ZDR endpoints only, no data collection, and only
# providers that honour every parameter we send (structured output, max_tokens).
ROUTING = {"zdr": True, "data_collection": "deny", "require_parameters": True}


@lru_cache(maxsize=1)
def get_provider():
    """Build the OpenRouter provider on first use. Never called at boot."""
    settings = load_settings()
    if not settings.key_configured:
        raise RuntimeError("err.noKey")
    from pydantic_ai.providers.openrouter import OpenRouterProvider

    return OpenRouterProvider(api_key=settings.openrouter_api_key)


# Reasoning off (AD-13, D-42): Haiku 5.5 reasons by default, which spent 55-70 % of the output
# tokens and about half the time of a 40 s attempt (Story 5.1 measurement).
REASONING = {"enabled": False}


def model_settings(max_tokens: int = MAX_OUTPUT_TOKENS) -> dict[str, Any]:
    """No temperature/top_p and no reasoning (AD-13); no SDK retries, the Proxy retries itself (AD-7)."""
    return {
        "openrouter_provider": dict(ROUTING),
        "openrouter_reasoning": dict(REASONING),
        "max_tokens": max_tokens,
        "max_retries": 0,
    }


def build_agent(model: "Model") -> "Agent":
    """The generation agent around any model (the OpenRouter model live, a stub in tests)."""
    from pydantic_ai import Agent, NativeOutput

    return Agent(
        model,
        output_type=NativeOutput(StudySetDraft),
        instructions=SYSTEM_PROMPT,
        retries=0,
        model_settings=model_settings(),
    )


@lru_cache(maxsize=1)
def get_agent() -> "Agent":
    """The live agent: OpenRouter model named by OPENROUTER_MODEL. Raises without a key."""
    from pydantic_ai.models.openrouter import OpenRouterModel

    settings = load_settings()
    return build_agent(OpenRouterModel(settings.openrouter_model, provider=get_provider()))


def _escaped_json(data: Any) -> str:
    """JSON with `<`, `>` and `&` as JSON unicode escapes, so no Note text can close the
    delimiter or open a tag of its own."""
    text = json.dumps(data, ensure_ascii=False)
    text = text.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")
    return text


def render_passages(passages: list[Passage]) -> str:
    """User message: instruction, then the Passages as escaped JSON inside the delimiter."""
    data = _escaped_json([{"id": p.id, "text": p.text} for p in passages])
    return f"{USER_INSTRUCTION}\n\n{DELIMITER_OPEN}\n{data}\n{DELIMITER_CLOSE}"


def build_simpler_agent(model: "Model") -> "Agent":
    """The Explain Simpler agent (Story 3.6): own prompts, a small output cap, no retries (NFR-5)."""
    from pydantic_ai import Agent, NativeOutput

    return Agent(
        model,
        output_type=NativeOutput(SimplerDraft),
        instructions=SIMPLER_SYSTEM_PROMPT,
        retries=0,
        model_settings=model_settings(SIMPLER_MAX_OUTPUT_TOKENS),
    )


@lru_cache(maxsize=1)
def get_simpler_agent() -> "Agent":
    """The live Simpler agent: OpenRouter model named by OPENROUTER_MODEL. Raises without a key."""
    from pydantic_ai.models.openrouter import OpenRouterModel

    settings = load_settings()
    return build_simpler_agent(OpenRouterModel(settings.openrouter_model, provider=get_provider()))


def render_simpler(passage: Passage, item: SimplerItem) -> str:
    """User message: instruction, then the one Passage and the Item as escaped JSON inside the delimiter."""
    data = _escaped_json(
        {
            "passage": {"id": passage.id, "text": passage.text},
            "item": {"question": item.question, "answer": item.answer, "quote": item.quote},
        }
    )
    return f"{SIMPLER_USER_INSTRUCTION}\n\n{SIMPLER_DELIMITER_OPEN}\n{data}\n{SIMPLER_DELIMITER_CLOSE}"


async def run_once(agent: "Agent", prompt: str, *, timeout: float) -> StudySetDraft:
    """One model call; returns the parsed draft (still unchecked by the count rules)."""
    result = await agent.run(prompt, timeout=timeout)
    return result.output
