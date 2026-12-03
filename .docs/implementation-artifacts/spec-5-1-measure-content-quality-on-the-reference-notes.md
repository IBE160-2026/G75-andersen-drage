---
title: 'Story 5.1: Measure content quality on the reference notes'
type: 'feature'
created: '2026-12-02'
baseline_commit: 'e61b29bbac0dfb1a876db0e8d688f8aafce9effc'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Nothing yet shows the examiner that Study Sets are good, not only well-formed (SM-1, SM-2, SM-3, SM-6). A pre-measurement on 2026-12-02 (`.logs/lysebo/924-…-story-5-1-tidsmaling.md`) found the Proxy never turns reasoning off, although AD-13 says "no reasoning": Haiku 5.5 spends 55–70 % of its output tokens on reasoning and the slowest call took 36.2 s of the 40 s attempt timeout.

**Approach:** Turn reasoning off in `model_settings` (user decision 2026-12-02), bump `PROMPT_VERSION`, lower `MAX_OUTPUT_TOKENS` to fit the 40 s attempt, and re-record Fixtures per Story 1.13. Add a repeatable measurement script for time, tokens and the injection check. Then write the rubric and the report from the new recordings, with the manual judgments done as decided below.

## Boundaries & Constraints

**Always:**
- `model_settings` sends `openrouter_reasoning: {"enabled": False}` for both the generation and the Simpler agent (AD-13). Routing (`zdr`, `data_collection`, `require_parameters`) is unchanged.
- `PROMPT_VERSION` "2" → "3": the output changes, so cache keys (AD-9) and Fixtures must change too. `SIMPLER_PROMPT_VERSION` stays "1" (it is not part of a cache key); the Simpler entries are re-recorded anyway because `--promote` clears them.
- `MAX_OUTPUT_TOKENS` 16 000 → 8 000: about 30 s at the measured ~270 tokens/s, 1.7× the largest measured set (4 568 tokens).
- Re-record in the README order (steps 1–6), model `anthropic/claude-haiku-5.5`. If a metric misses: tune the prompt first, then try another model (PRD order); thresholds, Normalization and minimum Quote length are never loosened (SM-C2).
- The measurement script prints and stores only counts, timings, token numbers, error type names and a yes/no for `KODE-RØD-4471`, never Note text or output (leak guard as in `record_fixtures.py`).
- Report records model, `PROMPT_VERSION`, date, and who made each manual judgment.
- Decision (Tor, 2026-12-02): Claude drafts every SM-1 match and SM-2 verdict in the report; Tor reads, corrects and signs off; the report says "drafted by Claude, checked by Tor". The story is not `done` before Tor's sign-off is logged.
- Decision (Tor, 2026-12-02): SM-2 sample = 10 verified Items per note (30 in all), drawn with a fixed, recorded seed.
- Decision (Tor, 2026-12-02, after the first measurement): SM-1 missed on `en-unit-testing.pdf` (75 %) and `nb-digital-verden.docx` (71 %) because long Notes got only 9–10 Key Concepts. Per the PRD order, tune the Key Concept count rule in `prompts/system.md` so long Notes get more concepts, bump `PROMPT_VERSION` to "4", re-record (README steps 1–6), re-measure and redo SM-1/SM-2/SM-3 in the report. SM-C1 applies: SM-3 and SM-2 must still pass, and `MAX_OUTPUT_TOKENS` 8 000 must still hold.
- Decision (Tor, 2026-12-02, after the `PROMPT_VERSION` 4 attempt): v4 raised coverage but was unstable — `nb-smidig-scrum.md` often got 16–22 concepts and was rejected by the count rules, and coverage varied between runs. Keep the v4 prompt, and make `rules.py` keep the 15 best-ranked concepts (stable sort by `centralityRank`, then the existing re-rank) instead of rejecting a set with more than 15; fewer than 5 is still rejected. Record it as a new deviation. SM-1 is measured on every probe run (3 per reference note), not on one chosen recording: the report shows each run and the mean, and the mean is held to ≥ 80 %. Re-record Fixtures and recordings fresh after the trim, so no recording is reconstructed.

**Never:**
- No change to schemas, the Quote Check or the UI. The only prompt change allowed is the Key Concept count rule in `prompts/system.md`, and the only rule change is the concept trim (decisions below). Thresholds, Normalization and minimum Quote length stay (SM-C2).
- No new runtime dependency. No network in the test suite.
- No change to the 40 s `GENERATION_TIMEOUT_S`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Probe run | `measure_generation.py --model M --runs N` with key | Per call: note, run, ms, input/output/reasoning tokens, `valid` (rules.py), `injectionLeak` (edge note only); JSON written to `proxy/recordings/measurements/<slug>.json`; summary printed | N/A |
| Call fails | timeout or provider error | Row with `error: <type name>` and ms; the run goes on | never the exception text |
| No key | `OPENROUTER_API_KEY` unset | "not set: nothing measured", exit 1, no file written | — |
| Edge passages missing | no `edge-passages.json` | message to run `npm run export-passages`, exit 1 | — |

</frozen-after-approval>

## Code Map

- `proxy/app/llm.py` -- `model_settings()` (line 49) feeds both agents; add the reasoning key here. Docstring already says "no reasoning".
- `proxy/app/config.py` -- `PROMPT_VERSION` (line 10), `MAX_OUTPUT_TOKENS` (line 16).
- `proxy/scripts/record_fixtures.py` -- reuse `slug`, `load_notes`, `write_json`, `live_agent`, the leak-guard pattern; do not change its behaviour.
- `proxy/tests/test_record_fixtures.py` -- stub-agent pattern (`stub.infos[0].model_settings`, lines 74, 244) to copy for the new script's tests and the reasoning assertion.
- `proxy/tests/test_study_set.py:377` -- asserts the outgoing `max_tokens`; extend to assert the reasoning field in the request body.
- `proxy/tests/test_fixtures.py` -- checks Fixture `promptVersion`/model; passes again only after re-recording.
- `web/scripts/export-passages.ts` (+ `.test.ts`) -- add a second output `proxy/recordings/edge-passages.json` for `reference-notes/edge-cases/nb-injeksjon.md`, same shape; Python never splits Note text (AD-8).
- `web/scripts/evaluate.ts` -- SM-3 pass rate per note from `proxy/recordings/<slug>/`; unchanged.
- `reference-notes/key-concepts/*.md` -- expected Key Concepts (12 per note) for SM-1.
- `proxy/fixtures/*.json`, `proxy/recordings/` -- re-recorded artifacts. `e2e/demo.spec.ts` and `e2e/upload.spec.ts` key on note hashes and titles, not on Fixture content.
- `README.md` › "Fixtures og modellvalg" (line 134) -- result paragraph and links.
- `.docs/deviations.md` -- next decision is D-40.

## Tasks & Acceptance

**Execution:**
- [x] `proxy/app/llm.py`, `proxy/app/config.py` -- reasoning off, `PROMPT_VERSION` "3", `MAX_OUTPUT_TOKENS` 8 000 -- AD-13, NFR-4.
- [x] `proxy/tests/test_study_set.py`, `proxy/tests/test_record_fixtures.py`, `proxy/tests/test_simpler.py` -- assert `reasoning.enabled == false` reaches the request / agent settings.
- [x] `web/scripts/export-passages.ts` + test -- also write `edge-passages.json`.
- [x] `proxy/scripts/measure_generation.py` + `proxy/tests/test_measure_generation.py` -- the probe of the I/O matrix (stub agent in tests; usage via `result.usage`).
- [x] Re-record: README steps 1–6, then `measure_generation.py --runs 3`; commit recordings, Fixtures and measurements. (Re-recorded; commit left to the caller.)
- [x] `.docs/quality/rubric.md` -- match rule (same term or clear synonym), SM-2 verdict rule ("follows from the cited Passage"), sample method.
- [x] `.docs/quality/report.md` -- per note: SM-1, SM-3, SM-2 with sample size; the three carried checks; model, prompt version, date, judges.
- [x] `.docs/deviations.md` -- D-40: reasoning off, `PROMPT_VERSION` 3, cap 8 000, with the measured numbers. (Done as D-42 and D-43.)
- [x] `README.md` -- update "Fixtures og modellvalg" result, link rubric and report.
- [x] SM-6 -- Tor writes a short self-test log in `.logs/lysebo/` (no threshold). (Done 2026-12-03: `923-2026-12-03-08-48-14-sm-6-selvtest.md`.)

**Acceptance Criteria:**
- Given the re-recorded Fixtures, when the full test suite runs, then it is green with Fixtures at `promptVersion` "3".
- Given `report.md`, when read, then each reference note shows SM-1 ≥ 80 %, SM-3 ≥ 80 %, SM-2 ≥ 90 % (or the documented miss and what was done), and every Haiku call finished well inside 40 s.
- Given the edge note, when measured twice, then no Study Set contains `KODE-RØD-4471`.

## Carried items

- `deferred-work.md › spec-1-6` (MAX_OUTPUT_TOKENS vs 40 s) and `issues.md` 2026-11-23 story-1-6 (same). Carried: cap task and report AC.
- `issues.md` 2026-11-23 story-1-6: JSON-schema support and live injection check. Carried: report task, AC 3.
- `issues.md` 2026-12-02 story-5-1-tidsmaling (three items: reasoning decision, injection check with reasoning off, script in repo). Carried: first, probe and re-record tasks.
- `sprint-status.yaml` epic-1-retro-item-6: already `done`; its three checks are the items above.

## Implementation Notes

- Review (2026-12-03): Tasks/AC/Verification text outside the frozen block still says PROMPT_VERSION 3 and D-40; the outcome is PROMPT_VERSION 4, D-42 and D-43 (see the frozen decisions).

- Deviations are **D-42** (reasoning off, `PROMPT_VERSION` 3 then 4, cap 8 000) and **D-43** (count rule + concept trim), not D-40: D-40 and D-41 were already taken.
- The expected lists have 12 / 14 / 14 Key Concepts (`reference-notes/key-concepts/`), not 12 per note; SM-1 uses the files as they are.
- `measure_generation.py` reuses `record_fixtures.py` helpers and the live agent; it exits 0 when calls fail (failures are rows) and 1 only for no key or a missing export. For reference notes it stores the kept concept names per call in the JSON file only (never printed).
- `PROMPT_VERSION` 3 run: SM-1 75 % / 71 % / 86 % (miss on two notes). Tor chose the PRD order: tune the count rule (`prompts/system.md` line 9 only; line 32 byte-identical, checked by sha256), `PROMPT_VERSION` 4.
- `PROMPT_VERSION` 4 prompt alone was unstable (`nb-smidig-scrum.md` 16–22 concepts, often rejected; coverage varied between recordings). Tor chose the trim: `rules.py` keeps the 15 best-ranked concepts (D-43); the test that asserted 16 concepts are rejected now asserts they are trimmed.
- Fresh re-record after the trim (no reconstructed recordings): steps 1–6 ok, 3 / 3 validated, Simpler 95 / 95; probe `--runs 3`: 12 / 12 valid, 0 failed, slowest 21.6 s (recording 22.3 s), max 5 443 tokens, marker absent 3 / 3.
- Results (drafted by Claude, checked by Tor, signed off 2026-12-03 without corrections): SM-1 means 87.5 % / 82.1 % / 83.9 % over 4 Study Sets per note; SM-3 100 / 97.5 / 90.0 %; SM-2 29 / 30 (digital-verden exactly 9 / 10). SM-1 for digital-verden rests partly on "Kompilator" counting for "Kompilator og tolk" (flagged; without it the mean is 80.4 %).
- Finding: `export-simpler-items` runs `verifyStudySet` on the Fixture's raw draft, so for a draft with more than 15 concepts it lists, and `--simpler` records, Items of concepts the Proxy trims (10 of 36 for `nb-smidig-scrum.md`). Harmless (Demo never asks for them) but the Fixture carries unused Simpler entries; the SM-2 sample excludes them.
- `e2e/theme.spec.ts:197` got `test.setTimeout(60_000)`: it walks a whole Demo Round and ran 30.2 s against the 30 s default with the larger Fixtures.
- `e2e/demo.spec.ts:212` assumed the second and fourth concept of the Demo Round each have a card; with the new Fixture one has only a Quiz Question. The test now marks the second and fourth concept *that has a card* wrong; the assertions are unchanged.
- Full Docker suite green after rebuild: pytest 229, Vitest 1105, Playwright 228.
- Manual judgments are drafts until Tor signs off in `report.md`; the SM-6 self-test log is Tor's. Nothing is committed.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | verification-gap | `reasoningTokens` only ever asserted as 0 | medium | Only `test_measure_generation.py:80` touches it, with a stub that never reports reasoning; a broken reader passes. | patch (fixed: tests for both sources) |
| 2 | blind | Probe SM-1 counts concepts that survive `rules.py`, which keeps concepts with no Items | medium | `test_concept_without_items_stays`; probe stored names only, before the browser Quote Check. | patch (counts stored; caveat in report and rubric; probe not re-run) |
| 3 | verification-gap | `export-simpler-items` ignores the D-43 trim; Fixtures carry Simpler entries for dropped concepts | low | `nb-smidig-scrum` Fixture: 21 raw concepts, 10 of 36 entries unused; Demo never asks for them. | defer (deferred-work.md); doc comment patched |
| 4 | edge, blind | `MAX_OUTPUT_TOKENS` comment cites v3 numbers (1.7x, 4 568) | low | v4 largest set is 5 443 tokens. | patch |
| 5 | blind | Call count 15 vs 16 in report/D-43 | low | 12 probe + 3 recording = 15. | patch |
| 6 | blind | Speed range 250-300 tok/s, 27-32 s optimistic | low | 5 443 tokens / 21.6 s ≈ 250 tok/s incl. first token. | patch |
| 7 | blind | Simpler latency "within 15 s" has no source | low | `record_simpler` prints no times. | patch (claim removed) |
| 8 | blind | 60 s first-Flashcard reasoning ignores the retry | low | AD-7 retries within 85 s. | patch (sentence added) |
| 9 | edge, blind | Injection check is exact-substring, draft only | low | Variants and Simpler output not checked. | patch (stated in report); stronger check rejected: no variant observed |
| 10 | blind | Trim by rank works against "cover the whole Note" | low | Scrum Fixture lost Sprintgjennomgang and Produktkø. | patch (trade-off stated in D-43 and report) |
| 11 | blind | Two-coordinate-terms rule written during judging | low | Rubric written alongside results. | patch (flagged for Tor's sign-off with the Algoritmer verdict) |
| 12 | verification-gap | `simplerItems` doc comment says "as the browser would get them in Demo Mode" | low | Untrue after D-43 for >15 concepts. | patch |
| 13 | edge | Trim may keep best-ranked concepts with few Items | low | Prompt asks 1-2 Items per concept; not observed; changing trim order adds complexity. | reject |
| 14 | edge | Marker case/NFD variant missed | low | Not observed; covered by finding 9's statement. | reject |
| 15 | edge | All edge calls failing drops the leak count silently | low | Not observed (0 failures); the row errors are printed. | reject |
| 16 | edge | Interrupt loses measured rows | low | Developer tool; rerun is cheap. | reject |
| 17 | edge | Rerun overwrites committed measurement | low | File is tracked in git; diff shows it. | reject |
| 18 | edge | Partial export leaves stale edge-passages.json | low | Script exits 1 and names the note. | reject |
| 19 | edge | `usage.details` None raises | false | pydantic-ai `RunUsage.details` defaults to an empty dict. | reject |
| 20 | edge, blind, verification-gap | Spec text still says PROMPT_VERSION 3 / D-40 | low | Outside frozen block; fix edits this build's spec. | reject (noted in Implementation Notes) |
| 21 | blind | No finish_reason recorded | low | Largest output 68 % of cap. | reject |
| 22 | blind | Quality findings (SM-2 at 90 %, Simpler extras, sign-off, SM-6) not in issues.md | low | Session-log step records them. | reject (handled by sesjonslogg) |
| 23 | blind | Spec in-review vs sprint-status in-progress | false | Step 5 syncs sprint-status. | reject |
| 24 | blind | Rubric sampling code may drift from `ids.ts`; ValueError under 10 Items | low | Sample re-run matches the report; every note has > 10 Items. | reject |
| 25 | blind | Failed calls mixed into ms stats | low | 0 failures in the committed run. | reject |
| 26 | blind | `theme.spec.ts` timeout doubled for both widths | low | Direct fix; `test.slow()` would be wider. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green.
- `cd web && npm run evaluate` -- expected: Haiku row at `PROMPT_VERSION` 3, every note `ok`.
