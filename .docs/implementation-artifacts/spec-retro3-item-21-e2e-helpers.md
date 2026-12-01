---
title: 'Epic-3 retro item 21: shared e2e helpers in seed.ts, round.spec.ts grouped by story'
type: 'refactor'
created: '2026-12-01'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The epic-3 retro (`epic-3-retro-2026-11-30.md`, F9; action `epic-3-retro-item-21`) found e2e helpers copied across specs: `axeBlocking` byte-identical in six specs (plus a seventh copy named `blocking` in `consent.spec.ts` and inline copies in `shell.spec.ts` / `upload.spec.ts`), `overflow` in four, the main-scoped button locator in three (`button` / `btn`), and a second, different `playToResult` in `storage.spec.ts`. `round.spec.ts` is 1490 lines of mostly flat tests, with helpers spread over three clusters. The epic-2 item 16 that should have fixed this never fired.

**Approach:** Move the copied helpers into `e2e/seed.ts` and import them everywhere; give the generic Demo-loop helpers names that cannot be confused with `round.spec.ts`'s scripted `playToResult`; hoist `round.spec.ts`'s helpers to the top and wrap its tests in one `test.describe` per story that added them. Close `epic-2-retro-item-16` and `epic-3-retro-item-21` in `sprint-status.yaml`. Test-only change: no app code, same tests, same assertions.

</frozen-after-approval>

## Implementation Notes

**Shared in `e2e/seed.ts`:** `axeBlocking` (also replaces `consent.spec.ts`'s `blocking` and the inline copies in `generate`, `shell`, `upload`), `overflow` (also the inline copies in `consent`, `demo`, `shell`, `upload`), `mainButton` (was `button` / `btn`), `quote` (item 16 named it; `notat`, `round`, `simpler`, and the local copies in `generate` and `upload`), `startDemoRound` and `playRoundToResult` (from `storage.spec.ts`; the latter was its `playToResult`). `round.spec.ts`'s own `playToResult` stays local (it scripts one wrong concept and asserts 3 av 4) and is renamed `playToResultOneWrong`.

**Not shared:** `openOverview` (different signature and records in `notat` and `round`), the IndexedDB fault patches (each patches a different method or store), and `demo.spec.ts`'s Demo loop (it scripts wrong answers from stored records; not a copy).

**`round.spec.ts` grouping:** one `test.describe` per story, by the commit that first added each test (`git log -S`): 2.1, 2.2, 2.3 (gets the 320 px card/question test from the 2.2 cluster), 2.4 (gets the three Resultat tests from the 2.3 cluster), 2.5, 3.1, 3.2, and the existing 3.5 and 3.3 blocks. "Story 3.x: " prefixes inside titles are dropped where the describe now supplies them.

**Verification (done):** `docker compose --profile test build`, then `docker compose run --rm test`: Vitest 859, pytest 221, Playwright 198 passed. `npx playwright test --list` gives 198 tests before and after; the only title changes are the three `round.spec.ts` tests that lost their "Story 3.x: " prefix to the describe. `e2e/` has no `tsconfig.json`; checked with `npx tsc --noEmit --strict --target es2022 --module nodenext --moduleResolution nodenext --skipLibCheck --types node *.ts` in the test image: no errors in the changed code (one older error in untouched `upload.spec.ts:106`, a `Buffer` type nuance under these ad hoc flags).

**Files:** `e2e/seed.ts`, `e2e/{consent,demo,generate,notat,round,shell,simpler,storage,upload}.spec.ts`, `sprint-status.yaml` (items 16 and 21 done; item 16's text points to the re-deferred half), `deferred-work.md` (route-page loading → Story 4.3).

## Carried items

- `sprint-status.yaml › epic-2-retro-item-16`: the e2e-helper half is this spec; closed here as the retro's action 5 says. Its other half, "extract shared route-page loading", is not in action 5 and is not test code; re-deferred to Story 4.3 (the next route page) in `deferred-work.md` so it is not lost.
- `issues.md` / `deferred-work.md`: no other open item names these helpers or `round.spec.ts` grouping. The `waitForTimeout` items are AGENTS.md debt and out of scope.

## Review Triage Log

Blind Hunter, one pass:

- Orphan doc comment left in `generate.spec.ts` above `expectFailureView`: low, real. Patched (deleted).
- `quote` still copied in `generate.spec.ts` and `upload.spec.ts`: low, real (local closures, same body). Patched (imported from `seed.ts`).
- `seedConsent`'s comment sat above `SETTINGS_KEY` in `seed.ts`: low, real. Patched (moved).
- `round.spec.ts` helper heading said "Resultat helpers" but also holds `startRound`/`markCard`; missing blank line: low, real. Patched (heading "Resultat and Round-flow helpers (Stories 2.1–2.5)").
- Story 3.3 describe had no banner: low, real. Patched. Its place after 3.5 is kept (order the stories shipped in; header lists the same order).
- `sprint-status.yaml` item 16 marked done while its text still names route-page loading: medium, real. Patched (text points to item 21 and the deferred entry).
- Spec status and missing verification record: real, closed by finalizing this spec.
- Spec's `tsc -p e2e` command cannot work (no tsconfig): low, real. Patched (Verification names the command actually run).
- Re-deferred route-page work has no owner: false. `deferred-work.md` is a carry-forward source and the entry names Story 4.3, so the Story 4.3 spec search (`carry-forward.md`) finds it.
- Scrum title written in `seed.ts` and `demo.spec.ts`: low, rejected. `demo.spec.ts`'s `SAMPLES` is test data for all three samples; one shared string is not worth a new export.
- Older docs cite `round.spec.ts` line numbers and the name `playToResult`: low, rejected. Those are historical records of their time; rewriting them adds no value.
- `seed.ts` name no longer fits: false for this change. The user asked for `e2e/seed.ts`; its new header says it holds the shared helpers.
- `playRoundToResult` throws a `TypeError` if a heading format changes: low, rejected. Moved unchanged from `storage.spec.ts`; the heading is asserted visible first, so a failure still points at the right line.
