---
title: 'Story 3.6: Explain Simpler'
type: 'feature'
created: '2026-11-30'
baseline_commit: '37a36edffccd1afde463e297d3390b0e7a74a757'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A student who does not understand a Flashcard answer or a Quiz answer has no way to get it explained more simply. Any simpler text must still come from their own Note, or it cannot be trusted.

**Approach:** Add `POST /api/simpler` (one model call, no retry, 15 s) and a 'Forklar enklere' ghost button on the Flashcard back and on an answered Quiz Question. The browser Quote-Checks the result and shows it inline, or shows `simpler.fail` with the Item's own Quote. Nothing is stored. Refs: FR-16, FR-23 · AD-3, AD-6, AD-7, AD-11, AD-12, AD-19, AD-20, AD-21 · NFR-4, NFR-5 · UX-DR12.

## Boundaries & Constraints

**Always:**
- Proxy: `SimplerRequest` and `SimplerExplanation` in `schemas.py`; regenerate and commit `web/api/schema.d.ts`. Live: no key → 503 `simpler.fail`; otherwise exactly one `agent.run` with `timeout=SIMPLER_TIMEOUT_S`, the same `ROUTING`, Note text only as escaped JSON inside the delimiter. Any failure (timeout, HTTP, invalid output, `passageId` ≠ sent Passage ID, blank field) → 502/504 `{code: "simpler.fail"}`. Leak guard as `generation.py`: classify by type, never log text.
- Demo: `fixture["simpler"][itemId]` through the same validation function; missing Fixture or entry → `simpler.fail`. Demo sends no Note text (D-21).
- Its own prompt files and `SIMPLER_PROMPT_VERSION = "1"`. `PROMPT_VERSION` stays `"2"`, so no cache key or Fixture changes.
- Browser: `web/api/simpler.ts` checks `canSend` with fresh settings, is single-flight per `mode:itemId`, aborts at 20 s, never retries, and maps every failure to `simpler.fail`. It accepts the result only if `passageId` equals the Item's `passageId` and `quoteCheck` passes against the stored Passage.
- UI per DESIGN.md › Explain Simpler: ghost button in the actions row (Flashcard back: after the marks; Quiz: before the advance control). While pending the button is `pending` and the loading state shows in place. Result below the answer: text in `card-back` style with `lang`, then a Quote block + `SourceRef`. Failure: `ErrorMessage` `simpler.fail` + the Item's Quote block. One press = one request; a press while pending sends nothing.
- State lives in the Round screen keyed by Item ID (survives the mobile 'Kilde' tab, like `revealedId`); moving to another Item drops it; a late response for an Item no longer shown is discarded. Never in IndexedDB.

**Decisions (Tor, 2026-11-30):**
- Body (spine shape): `{mode, noteHash, itemId, passage: {id, text}, item: {question, answer, quote}}`; Demo sends `passage` and `item` as null. Flashcard: question = front, answer = back. Quiz: question = stem, answer = the correct option.
- Demo Fixtures: add the recording step now. `web/scripts/export-simpler-items.ts` runs the real `verifyStudySet` on each Fixture's `studySet` + exported Passages and writes `proxy/recordings/simpler-items.json` (`[{noteHash, items: [{itemId, passage, item}]}]`). `record_fixtures.py --simpler` makes one live call per Item with the Simpler agent and writes the raw outputs into `proxy/fixtures/{noteHash}.json › simpler`. The agent runs it with the key in `.env` (≈ 50 calls) and commits the result. Python computes no Item IDs.
- Loading: new key `simpler.pending` "Lager en enklere forklaring …" in a polite live line under the button, plus `pending` on the button.
- Scope: keep the whole story in one spec (~2 300 tokens).

**Never:** a retry anywhere; a request without a press; persisting a Simpler Explanation; changing `PROMPT_VERSION` or the study-set prompts; `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected |
|----------|--------------|----------|
| Live success | valid response, Quote in the Passage | explanation + Quote block + "Kilde: Pn" |
| Quote fails | Quote not in Passage, or other `passageId` | `simpler.fail` + Item's Quote |
| Timeout | model > 15 s | one call, 504 `simpler.fail` |
| Double press | second press while pending | no second request |
| Consent withdrawn | live, Consent declined | no request, `simpler.fail` |
| Demo, entry | Fixture has `simpler[itemId]` | validated entry shown |
| Demo, no entry | none | `simpler.fail` |
| Next Item / reload | explanation shown | gone; nothing stored |

</frozen-after-approval>

## Code Map

- `proxy/app/schemas.py` -- add `SimplerItem` (question, answer, quote), `SimplerRequest`, `SimplerDraft` (text, passageId, quote, language; `DraftStr`), `SimplerExplanation` (+ model, promptVersion).
- `proxy/app/llm.py` -- `build_simpler_agent(model)` (`NativeOutput(SimplerDraft)`, own prompts, `max_tokens` ≈ 1 000), `get_simpler_agent()` (lru_cache), `render_simpler(passage, item)` reusing the escape of `render_passages`.
- `proxy/app/simpler.py` (new) -- `explain(request, settings, agent)` one attempt; `validate_simpler(raw, passage_id|None, settings)`.
- `proxy/app/main.py` -- `POST /api/simpler`, live and `_demo_simpler` (reuse `FIXTURES_DIR`); guards already count live POSTs.
- `proxy/app/prompts/simpler-system.md`, `simpler-user.md` -- plain language, Note's language, Quote copied verbatim from the given Passage. (AGENTS.md pitfall: no typed `\uXXXX`.)
- `proxy/scripts/record_fixtures.py` -- add `--simpler` (reads `recordings/simpler-items.json`, uses `build_simpler_agent` + `render_simpler`, one attempt per Item, prints counts only; keep `FIXTURE_KEYS`). `web/scripts/export-simpler-items.ts` (new, `isMain` pattern of `export-passages.ts`) + npm script.
- `web/api/simpler.ts` (new) -- pattern of `api/studySet.ts` (`readSettings`, `sendMode`, `canSend`, `pending` map, merged signal).
- `web/core/simpler.ts` (new) -- pure `simplerRequestItem(item)` and `acceptSimpler(result, item, passagesById)` using `quoteCheck` (`core/verifyStudySet.ts:26`).
- `web/components/Simpler/*` (new) -- button + loading + result/failure; reuse `Button` ghost, `QuoteBlock`, `SourceRef`, `ErrorMessage`.
- `web/components/Flashcard/Flashcard.tsx`, `QuizQuestion/QuizQuestion.tsx` -- take a `simpler` slot; `Round/Round.tsx` owns `simpler` state keyed by Item ID, uses `note.passages`, `useAppSettings().waitForStatus` via `gateNeedsStatus`.
- `web/i18n/messages.ts` -- `simpler.button`, `simpler.fail` (EXPERIENCE.md text), `simpler.pending`.

## Tasks & Acceptance

**Execution:**
- [x] `proxy/app/{schemas,llm,simpler,main}.py`, prompts + `tests/test_simpler.py` -- endpoint; tests: one call on success, one call on invalid output (no retry), timeout → 504 after one call, other `passageId` → fail, no key, demo hit/miss/invalid entry, no text in logs.
- [x] `web/api/schema.d.ts` -- regenerate (`dump_openapi.py` + `npm run gen:api`).
- [x] `web/core/simpler.ts` + test -- accept/reject (Quote Check, passage mismatch).
- [x] `web/api/simpler.ts` + test -- gate, single-flight, 20 s abort, every error → `simpler.fail`, demo body has no text.
- [x] `web/components/Simpler/*`, `Flashcard`, `QuizQuestion`, `Round.tsx` + tests -- placement, pending, result, failure, state dropped on Item change.
- [x] `web/scripts/export-simpler-items.ts` + test, `record_fixtures.py --simpler` + test (stub agent) -- then run both live and commit `proxy/fixtures/*.json` with filled `simpler`; check every recorded entry with the browser's accept rule and report the pass count.
- [x] `e2e/simpler.spec.ts` -- `page.route` on `/api/simpler`: success, Quote failure, double press = 1 request, no request without press, reload clears; axe at 1280/320.
- [x] `.docs/deviations.md` D-33 (body shape, `SIMPLER_PROMPT_VERSION`, recording step, `simpler.pending`); EXPERIENCE.md › Microcopy; README bullet; close `issues.md` line "Simpler-oppføringer i Fixtures".

**Acceptance Criteria:**
- Given a revealed Flashcard or answered Quiz Question, when I press 'Forklar enklere', then exactly one `/api/simpler` request is sent and the loading state shows in place.
- Given a response whose Quote passes, then the explanation shows with its Quote block and reference, `lang` = the Note's language; otherwise `simpler.fail` with the Item's Quote.
- Given keyboard only, then 'Forklar enklere' is reachable in the actions row with a visible focus ring, and focus stays on it after the result.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open sprint-status `action_items` for "3.6", "Story 3.6", "Epic 3", FR-16, "simpler", "Explain".
- `issues.md` 2026-11-24 story-1-13: "Simpler-oppføringer i Fixtures (`simpler: {}`) må tas opp på nytt i Story 3.6 (D-15)". Carried: Decisions › Demo Fixtures and the recording task.
- `epic-2-retro-item-16`: not triggered; 3.6 adds no route page. Stays with 4.3.

## Implementation Notes

- `validate_simpler(raw, passage_id, *, model)` takes the model name instead of `settings` (Demo uses the Fixture's model); `promptVersion` is always `SIMPLER_PROMPT_VERSION`.
- Proxy status codes, all `simpler.fail`: 400 invalid request (the validation handler is path-aware), 404 Demo without Fixture/entry, 502, 503 no key, 504 timeout. Guards (403/413/429) keep `err.generation`; the browser maps everything to `simpler.fail`.
- The live line is `role="status"` (not `aria-live`), so `round.spec.ts`' `main [aria-live="polite"]` locator stays unique; it holds `simpler.pending`, then the explanation text, so the result is announced.
- `round.spec.ts` keyboard test: Tab now passes 'Forklar enklere' before the advance control.
- Recording 2026-11-30: 50/50 Items recorded, 50/50 pass `validate_simpler` and the browser accept rule (now guarded by `web/scripts/export-simpler-items.test.ts` and `proxy/tests/test_fixtures.py`). `proxy/tests/test_simpler.py` also checks that the rules drop no Item from the Fixtures, so the exported Item IDs match what Demo serves.
- Single-flight key is `mode:itemId` as specified; Item IDs can repeat across Notes, but only one Round screen is open per tab and the accept rule checks against the open Note's Passages.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-30): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG). Suite before patches: Vitest 845, pytest 217, Playwright 196/197 (`shell.spec.ts` skip link once, right after a Docker restart; 60/60 on `--repeat-each=3`).

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| VG1/BH5 | No test ties the committed `simpler-items.json` / Fixture `simpler` keys to today's `verifyStudySet` IDs | medium | Pre-verified gap: the export test asserts only `ok`; an ID-rule or extraction change would make Demo answer `simpler.fail` with CI green. | patch |
| BH1/EC1 | 403/413/429/500 on `/api/simpler` answer `err.generation` | low | Real: only `validation_error` checks the path. The browser maps every non-2xx to `simpler.fail`, so no user sees it, but the contract says every failure is `simpler.fail`. Direct correction at three sites. | patch |
| BH3 | `record_simpler` exits 0 when recorded entries fail `validate_simpler` | low | Real: only exceptions count (`record_fixtures.py` › `failures`). Direct correction. | patch |
| BH13 | Import order in `record_fixtures.py` | low | Real (`collections.abc` after `pathlib`); CI runs no Python linter, so nothing breaks. Direct correction. | patch |
| BH2 | Demo stamps old Fixture entries with today's `SIMPLER_PROMPT_VERSION` | low | Real only after a bump without re-recording; README and D-33 say to re-run steps 5–6. Fix adds a Fixture field. | reject |
| BH4/EC8/EC9 | Recording: no sync check, missing Fixture crashes mid-run, an outage rewrites `simpler` empty | low | Developer-only script run once per bump; every rewrite shows in `git diff` before commit. Fixes add guards and branches. | reject |
| BH6/EC3 | Single-flight shares the first caller's abort; key lacks `noteHash` | low | The only caller (`Round.tsx` › `explainSimpler`) already refuses a second press for an Item in flight, and one tab shows one Round. Key `mode:itemId` is the spec's decision. | reject |
| BH7 | Proxy accepts Passage/Item in a demo request; a Passage may be up to 1 MB | low | The browser never sends them in Demo (`api/simpler.ts`); Passages come from the extraction pipeline, not free input. Fix adds validation branches. | reject |
| BH8 | e2e "no second request" checks run right after the click | low | The deterministic check is `RoundScreen.test.tsx` (second press, `requestSimpler` called once) and `api/simpler.test.ts` (shared promise). | reject |
| BH9 | No e2e for Demo, Consent withdrawn, 404/503, missing Passage branch | low | Covered below e2e: pytest demo hit/miss/invalid, `test_every_recorded_fixture_entry_is_served`; Vitest gate, every error code, Consent re-read. | reject |
| BH10 | Spec, sprint-status, D-33 and `issues.md` statuses disagree | false | Sprint-status moves at step 5; `deviations.md` defines `done` as "in the app"; the carried item closes with the story. | reject |
| BH11 | Response `language` is never used | false | By design (spine H-21): the browser sets `lang` from the Study Set's language for all generated content; the field mirrors `StudySet`. | reject |
| BH12 | On failure the Item's Quote block and "Kilde: Pn" appear twice | low | This is the decided design (FR-16, DESIGN.md › Explain Simpler: "failure renders as an error message with the Item's Quote block"). | reject |
| BH14 | `test_simpler_prompt_version_is_its_own` hard-codes the versions | low | Cosmetic; a bump edits one assertion. | reject |
| EC2 | Simpler presses share the 10/min live budget with generation | low | Intended: AD-5 counts every live POST (`/api/study-set` and `/api/simpler`). | reject |
| EC4 | `explainSimpler` stuck pending if a step throws | false | None throws: `waitForStatus` only resolves, `requestSimpler` catches everything, `acceptSimpler` is pure. | reject |
| EC5 | Mode or Consent changes during the status wait → `simpler.fail` | low | Needs a settings change in another tab within the wait; the result (no request, `simpler.fail`) is safe. | reject |
| EC6 | Live without Consent/key: button shown, then `simpler.fail` | false | Decided in the I/O matrix ("Consent withdrawn → no request, `simpler.fail`"). | reject |
| EC7 | `itemId` max 300 chars while the concept slug is uncapped | low | Needs a concept name near 300 characters; none exists in any Fixture or recording. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck, contract diff).

**Manual checks:**
- Round › Flashcard back at 1280 px: Tab reaches 'Forklar enklere' after the marks with a visible focus ring; press it (Demo or live): loading in place, then explanation + Quote block, or `simpler.fail` + the card's Quote.
- Round › answered Quiz Question at 320 px: button usable (≥ 44 px), result wraps with no horizontal scroll; open 'Kilde' tab and back: the explanation is still there.
- Go to the next Item and reload: no explanation shown, no request in the network tab without a press.
