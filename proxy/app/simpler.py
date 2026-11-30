"""One Explain Simpler call (Story 3.6, FR-16): exactly one model call, no retry (NFR-5), 15 s (NFR-4).

Leak guard (NFR-5), as in `app.generation`: exceptions are classified by type only. Never
`str(exc)`, `logger.exception` or `exc_info` here; exception text can carry Note text or model output.
"""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from pydantic import ValidationError
from pydantic_ai.exceptions import ModelRequestTimeout, ModelTimeoutError, RunTimedOut

from .config import SIMPLER_PROMPT_VERSION, Settings
from .llm import render_simpler
from .schemas import SimplerDraft, SimplerExplanation, SimplerRequest

if TYPE_CHECKING:
    from pydantic_ai import Agent

SIMPLER_ERROR = "simpler.fail"


@dataclass(frozen=True)
class SimplerError:
    status: int
    code: str = SIMPLER_ERROR


def _status(exc: Exception) -> int:
    # TimeoutError also covers asyncio.TimeoutError from a lower layer.
    if isinstance(exc, (RunTimedOut, ModelRequestTimeout, ModelTimeoutError, TimeoutError)):
        return 504
    return 502  # HTTP, connection, refusal, invalid output, anything else


def validate_simpler(raw: Any, passage_id: str | None, *, model: str) -> SimplerExplanation | None:
    """The contract response from a raw model output (a `SimplerDraft` or its JSON form), or None.

    None when the shape is invalid, a field is blank, or `passage_id` is given and the draft cites
    another Passage. Demo passes None: it sends no Passage, so the browser checks the Passage ID.
    Fields are stripped; the Quote Check itself runs in the browser (AD-3).
    """
    try:
        draft = raw if isinstance(raw, SimplerDraft) else SimplerDraft.model_validate(raw)
    except ValidationError:
        return None
    if passage_id is not None and draft.passage_id.strip() != passage_id:
        return None
    return SimplerExplanation(
        text=draft.text.strip(),
        passage_id=draft.passage_id.strip(),
        quote=draft.quote.strip(),
        language=draft.language.strip(),
        model=model,
        prompt_version=SIMPLER_PROMPT_VERSION,
    )


async def explain(
    request: SimplerRequest, settings: Settings, *, agent: "Agent"
) -> SimplerExplanation | SimplerError:
    """One live attempt. Every failure is `simpler.fail`: 504 on a timeout, else 502."""
    if request.passage is None or request.item is None:  # the schema requires both for live
        return SimplerError(502)
    prompt = render_simpler(request.passage, request.item)
    try:
        result = await agent.run(prompt, timeout=settings.simpler_timeout_s)
    except Exception as exc:  # noqa: BLE001 -- classified by type, never logged
        return SimplerError(_status(exc))
    explanation = validate_simpler(
        result.output, request.passage.id, model=settings.openrouter_model
    )
    return explanation if explanation is not None else SimplerError(502)
