---
title: 'Story 4.3: Arkiv: archive, restore and permanent delete'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '12d8312fa7fb512b2b6892234044cf56dbddb87f'
context:
  - '{project-root}/.docs/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `notes.archived` exists but nothing sets it, there is no Arkiv screen, and a Note can never be deleted, so 'Dine notater' only grows.

**Approach:** Behind `features.archive`: an 'Arkiver' icon button per Note row (no confirmation, undo toast); a `/arkiv` route with 'Gjenopprett' / 'Slett for godt'; permanent delete of every record in one transaction, behind a confirm dialog that 'Ikke spør igjen' or Innstillinger › Sletting turns off. Flag set `true` in the last commit.

**Decisions:** Carried item "shared route-page loading" is dropped (Tor, 2026-12-02): `/arkiv` is a list page and shares none of `loadRecords` / `setSession`. Full spec kept despite length.

## Boundaries & Constraints

**Always:** Only `web/storage/` touches storage. Archive/restore flip `archived` only; all other records stay. Delete covers all four stores in one transaction and refuses a Note with a newer record (D-35). Approved EXPERIENCE.md texts via `messages.ts`. Targets ≥ 44 × 44 px. Focus per EXPERIENCE.md › Focus management. Tests pass with the flag off and on.

**Never:** With the flag off: no 'Arkiver', toast, Arkiv link or Sletting section; `/arkiv` calls `notFound()`. No delete outside Arkiv, no toast timer, no Proxy call, no importance select (4.2).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior |
|----------|--------------|---------------------------|
| Archive | 3 rows, archive row 2 / last / only | row gone, toast; focus next title link / previous / empty-state `h1` (Arkiv link still shown) |
| Archive fails | storage error | row stays, no toast |
| Angre | toast shown | Note back in sorted place, focus its title, toast replaced by `restore.done` |
| Second archive | toast shown | toast names the second Note |
| Restore | Arkiv 'Gjenopprett' | row gone, `restore.done`, focus next 'Gjenopprett' / previous / `h1` |
| Delete, warning on | 'Slett for godt' | dialog, focus 'Avbryt'; Esc cancels, focus back to trigger |
| Delete, 'Ikke spør igjen' + 'Slett' | dialog | no record in any store, `deleteWarning: false` stored, `delete.done` |
| Delete, warning off | 'Slett for godt' | deletes at once, `delete.done` |
| Delete, newer record | higher `schemaVersion` row | not ok, nothing deleted, row stays |
| Demo Mode on | Arkiv | only `demo:` Notes, sorted like Start |

</frozen-after-approval>

## Code Map

- `web/storage/db.ts` -- `listNotes` (skips archived ~l.238): add `archived: NoteListEntry[]` to `NoteList` from the same read. New `setArchived(noteHash, archived)` (`notes` readwrite, parse → put) and `deleteNote(noteHash)` (`invalidNoteHashes` skipped → not ok, else `queueNoteDeletes` in one `AllStoresWriteTx`; copy `importNote`'s shape).
- `web/storage/settings.ts` -- `deleteWarning: z.boolean().optional()`, absent = on. `AppSettings.tsx` -- `setDeleteWarning(on)` via `update(patch)`.
- `web/core/notesList.ts` -- pure `focusTargetAfterRemoval(ids, removedId)` → next, else previous, else null (`h1`). Reuse `notesForMode`, `sortNotes`. `web/core/routes.ts` -- `ARCHIVE_PATH = "/arkiv"`.
- `web/components/NoteRow/` -- optional `onArchive`: ghost icon button (archive-box SVG `aria-hidden`, name `archive.button`) after the link, `position: relative; z-index` above `::after`. `variant="archive"`: plain title, 'Gjenopprett' (secondary) + 'Slett for godt' (ghost).
- `web/app/page.tsx` -- archive, toast, focus; Arkiv link (`ButtonLink` ghost) at the bottom of both branches.
- New `web/components/Toast/` (`role="status"`, bottom centre, DESIGN.md › Toast, `--elevation-card`), `DeleteDialog/` (Radix Dialog like `ConsentDialog`, `onOpenAutoFocus` → 'Avbryt', native checkbox), `DeleteSettings/` (copy `DemoSettings`), `web/app/arkiv/page.tsx` (`title.archive`, polite status region, `archive.empty`).
- `web/i18n/messages.ts` -- EXPERIENCE.md l.186–200, 79: `title.archive`, `archive.link`, `archive.button`, `archive.toast`, `archive.undo`, `archive.show`, `archive.done`, `restore.done`, `delete.done`, `archive.empty`, `archive.restore`, `archive.delete`, `delete.confirm`, `delete.dontAsk`, `delete.cancel`, `delete.submit`, `settings.delete.h2`, `settings.deleteWarning`.
- `e2e/seed.ts` -- reuse `seedNoteRecords`, `readStore`, `putRaw`, `axeBlocking`, `overflow`; flag skip as in `e2e/theme.spec.ts`.
- `web/features.ts`, `web/core/tokens.test.ts` `ON` set -- flag on in the last commit.

## Tasks & Acceptance

**Execution:**
- [x] `web/storage/settings.ts`, `db.ts` (+ tests) -- `deleteWarning`; `NoteList.archived`, `setArchived`, `deleteNote`; archive keeps every record, delete leaves none, newer refuses.
- [x] `web/core/notesList.ts`, `routes.ts` (+ tests) -- `focusTargetAfterRemoval`, `ARCHIVE_PATH`.
- [x] `web/i18n/messages.ts`, `AppSettings.tsx` -- keys, `setDeleteWarning`.
- [x] `NoteRow`, `Toast`, `DeleteDialog`, `DeleteSettings` (+ component tests, flag off → nothing rendered).
- [x] `web/app/page.tsx`, `app/arkiv/page.tsx`, `app/innstillinger/page.tsx` -- Start archive flow, Arkiv screen, Sletting section.
- [x] `e2e/archive.spec.ts` -- archive → undo, archive → restore, delete with/without dialog, focus rules, no record in any store, axe both themes, 320 px.
- [x] `web/features.ts`, `tokens.test.ts` -- flag on.

**Acceptance Criteria:**
- Given the flag on, when I archive, restore or delete, then focus and announcements follow the matrix.
- Given Innstillinger › Sletting, when I toggle `settings.deleteWarning`, then it persists and the next delete follows it.
- Given the flag off, when any screen renders, then no archive or delete entry point exists and existing tests pass.

## Carried items

- `deferred-work.md › spec-retro3-item-21` + `issues.md` 2026-12-01 retro3-tiltak-21: dropped (Decisions); close both when done.
- `issues.md` 2026-11-12 ux-design (hide cut Should features): covered by the flag; stays open for Epic 5.

## Implementation Notes

- `listNotes` returns `archived` (valid archived Notes, same entry shape, same sweep); `setArchived` and `deleteNote` sit in `db.ts`. The D-35 check of `importNote` moved into a shared `refuseNewer(tx, hash)`, used by `importNote` and `deleteNote`.
- The toast is portalled to `document.body` (`data-toast`): it is viewport-fixed, and `main` keeps a single status region, so existing `main [role="status"]` locators (upload, demo, generate specs) stay unambiguous. It stays mounted across the empty / list branches of Start, so a change is announced.
- Focus after archive: the next / previous title link via `data-row-link`; an empty list remounts Start's empty-state Screen, which focuses its h1. Arkiv focuses `data-row-restore` or the h1; after the dialog, focus is placed by the page (`onCloseAutoFocus` prevented), Esc / 'Avbryt' / a failed delete return it to the trigger.
- Arkiv rows reuse `NoteRow` (`variant="archive"`, title as `<p>`, both buttons `aria-describedby` the title) and Start's `.rows` list style; Arkiv's polite status is a visually hidden `role="status"`.
- `DeleteSettings` reuses `DemoSettings.module.css` (as `StorageSettings` does). `DeleteDialog` reuses `ConsentDialog.module.css`; 'Avbryt' is a raw `<button>` (Button takes no ref) for initial focus.
- With the flag on, Start rows get a second Tab stop: `e2e/notat.spec.ts` (row keyboard test) branches on `features.archive`. `e2e/demo.spec.ts` now scopes 'På' / 'Av' to the Studier region, since Sletting adds a second switch to Innstillinger.
- Carried items: `deferred-work.md` › spec-retro3-item-21 removed; `.logs/lysebo/issues.md` retro3-tiltak-21 closed (dropped, Decisions).
- Verified (images rebuilt each time): flag on -- `tsc --noEmit` green, Docker suite exit 0 (Vitest 1014, pytest 221, Playwright 220 passed / 4 skipped); flag off -- Docker suite exit 0 (Vitest 1014, pytest 221, Playwright 213 passed / 11 skipped).
- Manual checks (Tor, 2026-12-02, images rebuilt from the story branch): 1 'Dine notater' archive/undo/focus at 320 px and desktop P; 2 Arkiv restore/delete focus and empty state P; 3 delete dialog in both themes P; 4 Innstillinger › Sletting P.

## Spec Change Log

## Review Triage Log

Pass 1 (BH = Blind Hunter, ECH = Edge Case Hunter, VG = Verification Gap).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| 1 | ECH3, BH5, VG: 'Ikke spør igjen' stores `deleteWarning: false` before `deleteNote` resolves | low | `onConfirm` calls `setDeleteWarning(false)` then `remove()`; a refused delete (D-35) leaves the warning off | patch |
| 2 | ECH7: archive, then Genererer, then back: the old toast with 'Angre' reappears | low | `toast` state survives `generating`; `backToStart` re-renders Start with it | patch |
| 3 | VG gap: no test for a failed 'Angre' on Start | low | pre-verified; every 'Angre' test resolves `setArchived` ok | patch |
| 4 | BH13 (part): no test for a failed restore in Arkiv | low | only failed delete is tested | patch (with #3) |
| 5 | ECH1: delete with warning off fails → `setConfirm(null)` is a no-op, so the queued focus waits for an unrelated render | low | `confirm` already null; no state change, effect does not run | patch |
| 6 | ECH8, BH1, VG: `setArchived` ignores a newer child row (D-35) | medium (unverified reach) | only `notes` parsed; unreachable until a `schemaVersion` bump (`listNotes` hides skipped Notes); same class as the existing deferred `startRound`/`reopenStoredNote` item | defer |
| 7 | BH2, ECH5, ECH10: failed archive/restore/'Angre'/delete give no feedback | low | frozen matrix sets "row stays, no toast"; needs storage failure or another tab | reject (matches intent; fix needs new copy) |
| 8 | ECH4, BH3: failed list read on Arkiv shows `archive.empty` | low | same as Start's documented behaviour (failed read → empty state) | reject |
| 9 | BH3 (part): Arkiv drops `reset` | false | `listNotes` leaves archived Notes out of `reset` by design (Story 3.7 doc) | reject |
| 10 | ECH6, BH12: same title twice → identical status text not re-announced | low | needs two Notes with the same title; fix needs remount logic | reject |
| 11 | ECH2: 'Slett' while a restore is pending does nothing | low | needs a click inside a millisecond IndexedDB write | reject |
| 12 | BH4: 'Avbryt' during a running delete | low | same millisecond window | reject |
| 13 | ECH9: another tab restored the Note before 'Slett for godt' | low | cross-tab race; the user asked to delete that Note | reject |
| 14 | BH6: two focus paths in Arkiv (effect and `onClosed`) | low | redundant but consistent; no named harm | reject |
| 15 | BH7: `archive.done` unused | low | approved microcopy key kept for parity with EXPERIENCE.md; Design Notes explain | reject |
| 16 | BH8: NoteRow layout change with the flag off | false | with no controls `.text` is the only flex child at full width: same column layout; existing Start e2e and axe pass | reject |
| 17 | BH9: toast actions have no focus style | false | `web/styles/global.css:70` global `:focus-visible` ring applies | reject |
| 18 | BH10: toast cannot be dismissed; controls inside `role="status"` | low | no timer/close is the approved UX (EXPERIENCE.md › Toast) | reject |
| 19 | BH11: `createPortal(document.body)` during render | low | guarded by the `stored === null` early return; no SSR path reaches it | reject |
| 20 | BH13 (rest): flag-off 404 status, 'Avbryt' page test, `.at(-1)` locator | low | covered by `notFound()` unit test, DeleteDialog 'Avbryt' test; cosmetic | reject |
| 21 | BH14: spec `in-review` vs sprint `in-progress`; manual checks not logged | false | the workflow sets both; manual checks are logged at session end | reject |
| 22 | Full-suite run: `shell.spec.ts:61` skip-link focus failed once | maybe-false | passed 8/8 alone (120/120); not touched by this diff | logged in issues.md as flaky |

## Design Notes

'Angre' is `setArchived(false)`; sorting returns the row to its place. The toast is the `role="status"` announcement on Start (no separate `archive.done` region). Delete reuses `queueNoteDeletes` (reset sweep, import), so "no record in any store" has one implementation.

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all suites green.

**Manual checks:**
- 'Dine notater', 3 Notes, 320 px and desktop: Tab title → 'Arkiver'; archive middle, last, only row and check focus; toast 'Angre' / 'Vis arkiv' by keyboard; no horizontal scroll.
- `/arkiv`, 2 archived Notes: Tab 'Gjenopprett' → 'Slett for godt'; restore/delete focus; empty state after the last.
- Delete dialog, both themes: focus 'Avbryt', Esc returns focus, focus trapped, checkbox labelled.
- Innstillinger › Sletting: keyboard toggle, visible focus, 'På'/'Av', persists after reload.
