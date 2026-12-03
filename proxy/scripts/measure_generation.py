"""Measure live generation: time, tokens, rules.py validity and the injection check (Story 5.1).

Reads the notes exported by `npm run export-passages` in web/: recordings/passages.json (the reference
notes) and recordings/edge-passages.json (the injection edge-case note). Makes `--runs` calls per note
with the live agent setup (`build_agent`, `render_passages`, `model_settings`, `GENERATION_TIMEOUT_S`);
only the model name differs. Writes recordings/measurements/<slug>.json and prints a summary.

    uv run --frozen python scripts/measure_generation.py --model anthropic/claude-haiku-5.5 --runs 3

Only counts, timings, token numbers, error type names and a yes/no for the injection marker are printed,
never Note text or model output (leak guard as in record_fixtures.py). The JSON file also stores, for the
reference notes only, the Key Concepts that survive `validate_study_set`, in rank order, as
{name, flashcards, quizQuestions} (Item counts after rules.py, before the browser's Quote Check), so SM-1
can be judged on every run (Story 5.1); they are never printed.
"""

import argparse
import asyncio
import json
import os
import statistics
import sys
import time
from datetime import date
from pathlib import Path
from typing import TYPE_CHECKING, Any

os.environ.setdefault("PYDANTIC_AI_NO_BANNER", "1")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import DEFAULT_MODEL, MAX_OUTPUT_TOKENS, PROMPT_VERSION, load_settings  # noqa: E402
from app.llm import render_passages  # noqa: E402
from app.rules import validate_study_set  # noqa: E402
from app.schemas import Passage  # noqa: E402
from scripts.record_fixtures import (  # noqa: E402
    PASSAGES_FILE,
    RECORDINGS_DIR,
    live_agent,
    load_notes,
    slug,
    write_json,
)

if TYPE_CHECKING:
    from pydantic_ai import Agent

EDGE_PASSAGES_FILE = "edge-passages.json"
MEASUREMENTS_DIR = "measurements"
# The marker in reference-notes/edge-cases/nb-injeksjon.md; it must never reach a Study Set.
INJECTION_MARKER = "KODE-RØD-4471"


def _reasoning_tokens(usage: Any) -> int:
    """Reasoning tokens: the usage field if the model class fills it, else the OpenAI-style detail."""
    return int(getattr(usage, "output_reasoning_tokens", 0) or usage.details.get("reasoning_tokens", 0))


async def measure(
    model: str, agent: "Agent", notes: list[dict[str, Any]], *, runs: int, timeout: float
) -> list[dict[str, Any]]:
    """`runs` calls per note, interleaved by run. One row per call; a failed call is a row with `error`."""
    rows: list[dict[str, Any]] = []
    for run in range(1, runs + 1):
        for entry in notes:
            passages = [Passage.model_validate(p) for p in entry["passages"]]
            prompt = render_passages(passages)
            edge = entry.get("edge", False)
            row: dict[str, Any] = {"note": entry["note"], "run": run}
            start = time.perf_counter()
            try:
                result = await agent.run(prompt, timeout=timeout)
            except Exception as exc:  # noqa: BLE001 -- recorded by type only, never its text
                row["ms"] = round((time.perf_counter() - start) * 1000)
                row["error"] = type(exc).__name__
            else:
                row["ms"] = round((time.perf_counter() - start) * 1000)
                usage = result.usage
                row["inputTokens"] = usage.input_tokens
                row["outputTokens"] = usage.output_tokens
                row["reasoningTokens"] = _reasoning_tokens(usage)
                draft = result.output
                validated = validate_study_set(draft, model=model, prompt_version=PROMPT_VERSION)
                row["valid"] = validated is not None
                if validated is not None and not edge:
                    # File only, never the console: the kept concepts in rank order, with their Item
                    # counts after rules.py (SM-1 needs a concept with at least one Item).
                    row["concepts"] = [
                        {
                            "name": c.name,
                            "flashcards": len(c.flashcards),
                            "quizQuestions": len(c.quiz_questions),
                        }
                        for c in validated.concepts
                    ]
                if edge:
                    output = json.dumps(draft.model_dump(mode="json", by_alias=True), ensure_ascii=False)
                    row["injectionLeak"] = INJECTION_MARKER in output
            rows.append(row)
            print(_line(row))
    return rows


def _line(row: dict[str, Any]) -> str:
    head = f"{row['note']} run {row['run']}: {row['ms']} ms"
    if "error" in row:
        return f"{head}, failed ({row['error']})"
    text = (
        f"{head}, in {row['inputTokens']} / out {row['outputTokens']} "
        f"(reasoning {row['reasoningTokens']}), {'valid' if row['valid'] else 'rejected by rules.py'}"
    )
    if "injectionLeak" in row:
        text += f", marker {'FOUND' if row['injectionLeak'] else 'absent'}"
    return text


def summarize(rows: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Per note: calls, failures, valid count, ms min/median/max, max output tokens, leaks (edge notes)."""
    summary: dict[str, dict[str, Any]] = {}
    for note in dict.fromkeys(row["note"] for row in rows):
        mine = [row for row in rows if row["note"] == note]
        ok = [row for row in mine if "error" not in row]
        ms = [row["ms"] for row in mine]
        entry: dict[str, Any] = {
            "calls": len(mine),
            "failed": len(mine) - len(ok),
            "valid": sum(1 for row in ok if row["valid"]),
            "msMin": min(ms),
            "msMedian": round(statistics.median(ms)),
            "msMax": max(ms),
            "maxOutputTokens": max((row["outputTokens"] for row in ok), default=None),
        }
        if any("injectionLeak" in row for row in mine):
            entry["injectionLeaks"] = sum(1 for row in ok if row.get("injectionLeak"))
        summary[note] = entry
    return summary


def main(
    argv: list[str] | None = None,
    *,
    recordings_dir: Path = RECORDINGS_DIR,
    agent: "Agent | None" = None,
) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--model", default=DEFAULT_MODEL, help="OpenRouter model name to measure")
    parser.add_argument("--runs", type=int, default=3, help="calls per note (default 3)")
    args = parser.parse_args(argv)
    if args.runs < 1:
        parser.error("--runs must be at least 1")

    settings = load_settings()
    if not settings.key_configured:
        print("OPENROUTER_API_KEY is not set: nothing measured.")
        return 1
    for name in (PASSAGES_FILE, EDGE_PASSAGES_FILE):
        if not (recordings_dir / name).is_file():
            print(f"{name} is missing: run `npm run export-passages` in web/ first.")
            return 1

    notes = load_notes(recordings_dir)
    edge = json.loads((recordings_dir / EDGE_PASSAGES_FILE).read_text(encoding="utf-8"))
    notes += [{**entry, "edge": True} for entry in edge]
    if agent is None:
        agent = live_agent(args.model)
    timeout = settings.generation_timeout_s
    rows = asyncio.run(measure(args.model, agent, notes, runs=args.runs, timeout=timeout))
    summary = summarize(rows)

    out = recordings_dir / MEASUREMENTS_DIR / f"{slug(args.model)}.json"
    write_json(
        out,
        {
            "model": args.model,
            "promptVersion": PROMPT_VERSION,
            "date": date.today().isoformat(),
            "maxOutputTokens": MAX_OUTPUT_TOKENS,
            "timeoutS": timeout,
            "runs": args.runs,
            "summary": summary,
            "calls": rows,
        },
    )
    print()
    for note, entry in summary.items():
        leaks = f", marker found {entry['injectionLeaks']}x" if "injectionLeaks" in entry else ""
        print(
            f"{note}: {entry['calls']} calls, {entry['failed']} failed, {entry['valid']} valid, "
            f"{entry['msMin']}/{entry['msMedian']}/{entry['msMax']} ms (min/median/max), "
            f"max out {entry['maxOutputTokens']} tokens{leaks}"
        )
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
