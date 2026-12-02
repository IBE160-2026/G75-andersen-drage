---
title: 'Story 4.2: Importance Level on Notes'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'e71326f712b85f7854a28be30460bac1cd6fa2ce'
context:
  - '{project-root}/.docs/implementation-artifacts/epic-4-context.md'
  - '{project-root}/.docs/standards/manual-checks.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A student with several exams cannot mark which Notes matter most, so 'Dine notater' is ordered only by last practised (FR-27, UX-DR29/30).

**Approach:** Behind `features.importance`, each 'Dine notater' row gets a native importance `<select>` (1–3, default 2) that persists `notes.importanceLevel`; the list sorts by level, then last practised. The story turns the flag on in its last commit.

## Boundaries & Constraints

**Always:** Options "1 – viktigst" / "2 – middels" / "3 – minst" from Microcopy keys; accessible name `importance.name`; the select is a sibling Tab stop after the title link and before 'Arkiver', never inside the link, above the link overlay, ≥ 44 × 44 px, `chip` type, `surface` + `line-strong` border (DESIGN.md › Importance select). After a change: stored in one `notes` transaction, list re-sorts at once, focus stays on the same Note's select, `importance.changed` is announced in a visually hidden polite `role="status"` region (AT only, the archive toast is left alone). Order survives reload. Tests pass with the flag off and on.

**Never:** Level affects Rounds, Readiness, Arkiv order or the Innstillinger export list. No schema migration (`importanceLevel` already exists). With the flag off: no select, no live region text, order by last practised only (today's behaviour).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Sort | A(2, today), B(1, 5 days), C(3, never), D(1, today) | D, B, A, C | N/A |
| Equal level and time | same level, same `lastPractisedAt` | existing tie-break: title (nb), then `noteHash` | N/A |
| Change | set C from 3 to 1 | C moves to its new place; announce "C: viktighet 1, nå nummer p i listen." (p = 1-based position after re-sort) | N/A |
| Write fails | storage error / missing Note | select reverts to stored level, order unchanged, nothing announced | `StorageResult` not ok |
| Flag off | any levels | order = last practised only | N/A |

</frozen-after-approval>

## Code Map

- `web/features.ts` -- `importance: false` → `true` in the last commit.
- `web/core/notesList.ts` -- `sortNotes` (last practised, title, hash). Add an opt-in importance-first ordering; keep the current default for Arkiv (`web/app/arkiv/page.tsx:67`) and `StorageSettings.tsx:43`.
- `web/storage/db.ts:549` `setArchived` -- template for `setImportanceLevel(noteHash, level)`: one `notes` readwrite tx, `parseRecord`, only the field changes, `abortQuietly` on failure.
- `web/storage/records.ts:47` -- Zod already limits `importanceLevel` to int 1–3.
- `web/components/NoteRow/NoteRow.tsx` -- start variant; `RowNote` must add `importanceLevel`; `.controls` already sits above the overlay. Put the select first in `.controls`, before 'Arkiver'. Mark it with `data-row-importance={noteHash}` for refocus.
- `web/app/page.tsx` -- Start list: uses `sortNotes`, `focusTitle` refocus effect, `setStored`, toast portal. Add the change handler, refocus to the select after re-render, and a visually hidden `role="status"` (the arkiv page pattern, `web/app/arkiv/page.tsx:136`).
- `web/i18n/messages.ts` -- add `importance.name`, `importance.changed` (texts in EXPERIENCE.md Microcopy l.184–185) and option keys `importance.option.1/2/3`.
- `.docs/deviations.md` -- last entry D-38; the option keys are new Microcopy, not in EXPERIENCE.md.
- `e2e/archive.spec.ts`, `e2e/seed.ts` -- seeding pattern (`seedNoteRecords`, `axeBlocking`, `overflow`, flag-off branch).

## Tasks & Acceptance

**Execution:**
- [x] `web/core/notesList.ts` -- add importance-first ordering (level asc, then the existing comparator); unit tests in `notesList.test.ts` for the matrix rows -- pure, testable order.
- [x] `web/storage/db.ts` -- add `setImportanceLevel`; tests in `db.test.ts`: only the field changes, other stores untouched, missing/invalid Note → not ok and nothing written, out-of-range level rejected.
- [x] `web/i18n/messages.ts` -- add the five keys.
- [x] `web/components/NoteRow/NoteRow.tsx` + `.module.css` -- optional `onImportanceChange?: (level: 1|2|3) => void`; renders the select only when given; tests in `NoteRow.test.tsx` (name, options, Tab order link → select → Arkiver, no select without the prop).
- [x] `web/app/page.tsx` -- with the flag on: pass the handler, sort importance-first, persist, update `stored`, refocus the select, announce; on failure keep state. Tests in `page.test.tsx` for re-order, focus, announcement, failure, flag off.
- [x] `e2e/importance.spec.ts` -- seed 3 Notes; change a level; check order, focus, announcement; reload keeps order; axe no serious/critical; no horizontal overflow at 320 px; flag-off branch has no select. No `waitForTimeout`.
- [x] `.docs/deviations.md` -- D-39: option keys `importance.option.1/2/3`; live region is visually hidden, not the toast.
- [x] `web/features.ts` -- turn the flag on (last commit).

**Acceptance Criteria:**
- Given `features.importance` is true, when 'Dine notater' renders, then every row has the select with the stored level selected and accessible name `importance.name`, Tab order title link → select → 'Arkiver'.
- Given I change a level, when the store succeeds, then the list re-orders at once, focus stays on that Note's select, `importance.changed` is announced politely, and a reload shows the same order.
- Given levels differ, when a Round starts or Readiness shows, then they are the same as with all levels at 2.
- Given `features.importance` is false, when the list renders, then no select shows and order is last practised only.

## Carried items

- `issues.md` 2026-11-12 ux-design: cut and hide unfinished Should features by 2026-12-06. Covered: this story ships the importance flag on before the cutoff; the item stays open for Epic 5 (it covers other Should features too).
- `deferred-work.md` and `sprint-status.yaml` open `action_items`: searched for `4.2`, `4-2`, `FR-27`, `importance`, `Epic 4`. None found.

## Implementation Notes

- Implemented directly from the spec (no subagent). Commits `a32171c` (feature, flag off) and `45497b0` (flag on).
- `core/notesList.ts`: `sortNotes` now uses a shared `byPractised` comparator; `sortNotesByImportance` puts level first. `IMPORTANCE_LEVELS` / `ImportanceLevel` live there too.
- `storage/db.ts` `setImportanceLevel`: rejects a level outside 1–3 inside the transaction (aborted, nothing written).
- `NoteRow`: the select is controlled by the stored level, so a failed write leaves the old value; a Note without `importanceLevel` (Arkiv, old callers) shows the default 2.
- Rounds and Readiness cannot read the level: `composeRound` and `readiness` take no Note (types), so the AC holds by construction; no extra test.
- Flag-on side effects in existing tests: Start row Tab-stop counts (`page.test.tsx`), `e2e/archive.spec.ts` and `e2e/notat.spec.ts` Tab order now step over the select; `tokens.test.ts` lists `importance` as on.
- The flag-off unit test first failed in Docker: two "today" timestamps made a few ms apart. They now share one value.
- Manual checks (Tor, 2026-12-02, `web` image rebuilt from the story branch): 1 keyboard Tab order, focus kept after a change, NVDA announcement P; 2 320 px without horizontal scroll, select ≥ 44 px P; 3 select visible in Kveldsmodus P; 4 order kept after reload P.
- Verification: Docker suite green with the flag on (1032 Vitest, 221 proxy, 223 e2e passed, 5 skipped). With the flag off, all e2e tests pass; only `tokens.test` fails, as expected, since it pins the shipped flags. One run hit the known flaky `shell.spec.ts:61` (`issues.md` 2026-12-02 story-4-3); the rerun was green.

## Spec Change Log

## Review Triage Log

Pass 1 (blind-hunter, edge-case-hunter, verification-gap). Patches applied in one commit.

| # | Source | Finding | Verdict | Evidence | Route |
|---|--------|---------|---------|----------|-------|
| 1 | verification-gap | Refocus effect never exercised: both tests move the Note up, so React never moves the focused row | medium | Pre-verified gap; up-moves leave C in place under keyed reconciliation | patch: unit + e2e down-move (D→3, Beta→3) |
| 2 | blind, edge, verification-gap (other) | `changeImportance` builds `next` from the `stored` it saw before the await; an archive during the write reappears | medium | Old closure in `page.tsx`; the new unit test "an archive that lands while the level write is pending" fails without the fix | patch: pure `setStored(prev => …)`, place from `storedRef` |
| 3 | blind, edge | `ranking` stays true if `setImportanceLevel` rejects | false | `setImportanceLevel` catches every error in its body and `withDb` catches open failures (`connection.ts:96-111`); the promise never rejects | rejected |
| 4 | blind, edge | A second arrow-key change during the pending write is dropped | low | Real, but the IndexedDB write takes milliseconds; a fix needs a queue (new state, branches) | rejected (low, fix adds complexity) |
| 5 | blind | Controlled select snaps back to the old value during the await | low | Lasts the length of one IndexedDB write; not perceivable | rejected (low) |
| 6 | blind | A failed write gives no feedback | false | Frozen I/O matrix: "nothing announced" on failure | rejected (intent) |
| 7 | blind | The same announcement twice is not re-read | false | No-op changes are filtered (`next !== level`), so consecutive texts always differ in title or level | rejected |
| 8 | blind | No test that the archive toast survives a level change | low | D-39 claims it; the test is a direct addition | patch: unit test |
| 9 | blind | No test that Arkiv and the export list ignore the level | false | `arkiv/page.tsx` and `StorageSettings.tsx` are unchanged and call `sortNotes`, which never reads `importanceLevel` | rejected |
| 10 | blind | EXPERIENCE.md not updated while D-39 is `done` | false | Legend: `done` = "in the app; planning doc still to update" (Story 5.3 reconciles) | rejected |
| 11 | blind | Level constants live in `notesList.ts`, apart from the Zod range | low | No caller diverges today; moving them is churn | rejected (low) |
| 12 | blind | Level check duplicated in `NoteRow` and `db.ts` | low | Two copies of the same predicate | patch: shared `isImportanceLevel` |
| 13 | blind | `sortNotesByImportance` gives NaN for a missing level | false | The type requires `importanceLevel`; Zod validates every stored Note | rejected |
| 14 | blind | Select lacks `color-scheme` / focus style; dark axe test may not hit Kveldsmodus | false | `global.css:11-15` sets `color-scheme` per theme and `:focus-visible` globally (l.70); the theme follows `prefers-color-scheme` without a stored choice | rejected |
| 15 | blind | Archive-off + importance-on combination untested | false | `NoteRow.test.tsx` renders the select without `onArchive` | rejected |
| 16 | edge | Refocus pulls focus back if the user moved away during the write | low | Window is one IndexedDB write; fix adds a guard | rejected (low) |
| 17 | edge | Spec claims tests pass with the flag off, but `tokens.test` pins the flag | low | By design since Story 4.3: cutting a feature edits that pin; all e2e pass with the flag off | rejected (low) |

## Design Notes

Refocus: React may move other rows' DOM nodes instead of the focused one, but a moved focused node can lose focus, so refocus the select explicitly after render, as `focusTitle` does for links. Position `p` is computed from the re-sorted displayed list (current mode only).

## Verification

**Commands:**
- `docker compose --profile test build; docker compose run --rm test` -- expected: unit, typecheck, lint and e2e pass.

**Manual checks:**
- 'Dine notater' with 3 Notes (flag on), keyboard: Tab goes title → importance select → 'Arkiver' per row; visible focus on the select; change a level with arrow keys/Enter; focus stays on the select in its new place; screen reader (NVDA) reads `importance.changed`.
- Same screen at 320 px: no horizontal scroll, select and 'Arkiver' fit or wrap under the title, nothing overlaps, select ≥ 44 px tall.
- Same screen in Kveldsmodus: select border and text visible.
- Reload after a change: same order.
