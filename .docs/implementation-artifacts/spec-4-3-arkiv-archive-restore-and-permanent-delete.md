---
title: 'Story 4.3: Arkiv: archive, restore and permanent delete'
type: 'feature'
created: '2026-12-02'
status: 'in-progress'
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
- Manual checks: not run (Tor).

## Spec Change Log

## Review Triage Log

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
