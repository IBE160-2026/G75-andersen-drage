"""Proxy configuration, read from the environment (AD-14, spine Config row).

Every variable except OPENROUTER_API_KEY has a default in compose.yaml; the
defaults here only matter when running outside Compose (tests, local uv run).
"""

import os
from dataclasses import dataclass, field

PROMPT_VERSION = "4"  # bump on every study-set prompt change (prompts/system.md, prompts/user.md)
# Explain Simpler (Story 3.6): its own prompts (prompts/simpler-*.md) and version; bump on every change there.
SIMPLER_PROMPT_VERSION = "1"
PROVIDER_NAME = "OpenRouter"
DEFAULT_MODEL = "anthropic/claude-haiku-5.5"
# Output cap per model call, sized to the 40 s attempt (D-42): the largest measured Study Set
# (PROMPT_VERSION 4, reasoning off) was 5 443 tokens, so this is ~1.47x; at the measured ~245-250
# tokens/s (first token included) a call that runs to the cap ends after ~33 s.
MAX_OUTPUT_TOKENS = 8_000
# Output cap for one Simpler Explanation: a few sentences plus one Quote.
SIMPLER_MAX_OUTPUT_TOKENS = 1_000
# Request body cap (Story 1.7); larger bodies get 413 before the route runs.
MAX_BODY_BYTES = 8 * 1024 * 1024
DEFAULT_RATE_LIMIT_PER_MIN = 10


def _split(value: str) -> list[str]:
    return [part.strip() for part in value.split(",") if part.strip()]


def _origins(value: str) -> list[str]:
    """Normalised allow-list entries: trailing `/` stripped, lowercased."""
    return [part.rstrip("/").lower() for part in _split(value)]


def _rate_limit(value: str | None) -> int:
    """Invalid or < 1 falls back to the default instead of failing every request."""
    try:
        limit = int(value or DEFAULT_RATE_LIMIT_PER_MIN)
    except ValueError:
        return DEFAULT_RATE_LIMIT_PER_MIN
    return limit if limit >= 1 else DEFAULT_RATE_LIMIT_PER_MIN


@dataclass(frozen=True)
class Settings:
    openrouter_api_key: str = ""
    openrouter_model: str = DEFAULT_MODEL
    generation_timeout_s: float = 40.0
    # Total Proxy deadline per /api/study-set request (AD-7). Fixed, not read from the environment.
    generation_deadline_s: float = 85.0
    simpler_timeout_s: float = 15.0
    allowed_origins: list[str] = field(default_factory=list)
    rate_limit_per_min: int = DEFAULT_RATE_LIMIT_PER_MIN

    @property
    def key_configured(self) -> bool:
        return bool(self.openrouter_api_key.strip())


def load_settings() -> Settings:
    env = os.environ
    return Settings(
        openrouter_api_key=env.get("OPENROUTER_API_KEY", "").strip(),
        openrouter_model=env.get("OPENROUTER_MODEL") or DEFAULT_MODEL,
        generation_timeout_s=float(env.get("GENERATION_TIMEOUT_S") or 40),
        simpler_timeout_s=float(env.get("SIMPLER_TIMEOUT_S") or 15),
        allowed_origins=_origins(
            env.get("ALLOWED_ORIGINS") or "http://localhost:3000,http://127.0.0.1:3000"
        ),
        rate_limit_per_min=_rate_limit(env.get("RATE_LIMIT_PER_MIN")),
    )
