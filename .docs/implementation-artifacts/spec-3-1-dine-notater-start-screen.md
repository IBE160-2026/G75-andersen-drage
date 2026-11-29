---
title: "Story 3.1: 'Dine notater' start screen"
type: 'feature'
created: '2026-11-29'
status: 'done'
baseline_commit: 'b192f0a5047fa895d07aca1db203c67b01f4c0db'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Start always shows `start.empty`, even with stored Notes, so a returning student must re-upload to reach a Note. Nothing records when a Note was last practised.

**Approach:** Start lists the stored non-archived Notes as Note rows (link to Notatoversikt + `row.lastPractised`), with the drop zone under `h2` 'Legg til et notat'. The answer that completes a Round sets the Note's `lastPractisedAt` in the same transaction. Refs: FR-25, FR-11 · AD-10, AD-11, AD-21 · NFR-6, NFR-7 · UX-DR3, UX-DR5, UX-DR24, UX-DR29.

## Boundaries & Constraints

**Always:**
- With Notes: `h1` "Dine notater" (`title.notes`); `<ul>` of `<li>` rows; then `h2` "Legg til et notat" (new key `start.add`) over drop zone, Note meta, its inline errors, 'Prøv demomodus' and `ConsentNotice` (today's Start content, unchanged behaviour). Without Notes: today's `start.empty` screen, no `h2`.
- Demo Notes (Tor, 2026-11-29, option B): only the current mode's Notes are listed. Demo Mode on (`settings.demoMode`) → only `demo:` Note keys; off → only live keys. Flipping the switch changes the list on the next render of Start. Add `isDemoKey` next to `demoKey` in `web/core/ids.ts`.
- Order: `lastPractisedAt` newest first, never practised last; ties by title (`localeCompare` "nb"), then `noteHash`.
- Row (DESIGN.md › Note row, mockup key-start frame b): title is a Next `<Link>` to `notePath(noteHash)`, `::after` stretched over the row, one-line ellipsis, `title` attribute = full title, link text = full title; meta line `row.lastPractised` in `ink-muted`; row hover `surface-hover`, focus ring around the row; `line` dividers.
- `row.lastPractised` texts (approved): "Sist øvd i dag" / "Sist øvd i går" / "Sist øvd for {n} dager siden" / "Ikke øvd ennå"; days = local calendar-date difference from now; a future or unparseable timestamp reads "i dag". Keys `row.lastPractised.today|yesterday|days|never` (D-27).
- Start renders nothing until the list read settles (no empty-state flash, `h1` focused once on mount). A failed list read shows the empty state (storage errors are Story 3.7).
- `lastPractisedAt` = the completing answer's `answeredAt`, written in the `recordAnswer` transaction; a missing or invalid Note record is skipped, never fails the answer. A repeat (double press) writes nothing.
- Opening a row reads only IndexedDB: zero `/api/` requests after the click.

**Never:** Readiness Score or gap note on rows (3.2), importance select / 'Arkiver' / Arkiv link (Epic 4), cache-hit on re-upload (3.3), new IndexedDB version or field, changes to Notatoversikt, a new route page, `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | State | Expected |
|----------|-------|----------|
| Mixed | A practised yesterday, B today, C never | B, A, C; "i går", "i dag", "Ikke øvd ennå" |
| Archived | D `archived: true` | not listed; only D stored → empty state |
| Demo Mode | live Note L, demo Note S | off: L only; on: S only |
| Invalid record | one `notes` row fails Zod | left out, others listed |
| Days | practised 23:50 yesterday, now 00:10 | "Sist øvd i går" |
| Round completes | last Item answered | `complete` Round and Note `lastPractisedAt` in one tx; back on Start, Note is first |
| Write fails | tx aborts | neither Round nor `lastPractisedAt` changes |

</frozen-after-approval>

## Code Map

- `web/app/page.tsx` -- Start. Add the list read and branch; keep the upload/gate/Generating flow untouched. `web/app/page.module.css` for the section.
- `web/components/NoteRow/NoteRow.tsx` (+ `.module.css`, new) -- one row; tokens as in `web/components/Result/Result.module.css`.
- `web/storage/db.ts` -- new `listNotes(): StorageResult<NoteRecord[]>` (`getAll("notes")`, `NoteRecordSchema.safeParse`, drop invalid and archived); `recordAnswer` (:383) adds `"notes"` to the transaction and puts `{...note, lastPractisedAt: answeredAt}` when `finished`.
- `web/core/notesList.ts` (new, pure) -- `sortNotes(notes)` and `lastPractisedLabel(iso, now) → FormattedMessage` (`MessageKey` + vars, as `pageTitle` uses).
- `web/core/routes.ts` -- `notePath` (reuse).
- `web/i18n/messages.ts` -- `start.add`, `row.lastPractised.*`.
- `web/components/EmptyState`, `Screen`/`ScreenHeading`, `DropZone`, `ConsentNotice` -- reuse unchanged.
- `e2e/notat.spec.ts` -- `NOTE`, `studySet()`, `axeBlocking`, `openOverview` pattern; `e2e/seed.ts` `seedNoteRecords` (seeds one Note per call), `readStore` (add `"notes"`). `e2e/round.spec.ts` helpers for completing a Round.
- Existing e2e that return to `/` after storing a Note and expect `start.empty`: update to the list (find with grep for "ingen ennå").

## Tasks & Acceptance

**Execution:**
- [x] `web/core/ids.ts` (`isDemoKey`), `web/core/notesList.ts` + `notesList.test.ts` -- mode filter, sort and label; tests: demo on/off filter, today, yesterday, n days, never, midnight edge, future, ordering ties.
- [x] `web/storage/db.ts` + `db.test.ts` -- `listNotes` (archived, invalid); completing answer sets `lastPractisedAt` (flashcard-only and quiz Rounds), repeat writes nothing, missing Note still completes, aborted tx changes neither.
- [x] `web/i18n/messages.ts` -- new keys.
- [x] `web/components/NoteRow/*`, `web/app/page.tsx`, `page.module.css` -- list, `h2`, empty branch, loading render nothing.
- [x] Start component test (`web/app/page.test.tsx` or `NoteRow.test.tsx`) -- rows, order, `title` attribute, empty state without `h2`.
- [x] `e2e/notat.spec.ts` -- seeded Notes on `/`: `h1`, `document.title`, order, meta; brand link from Notatoversikt back to the list; click a row → Notatoversikt `h1`, zero `/api/` requests after the click; empty DB → `start.empty`, no `h2`; axe 1280/320, no horizontal scroll at 320 px.
- [x] `e2e/round.spec.ts` -- complete a Round → brand link → that Note first, "Sist øvd i dag".
- [x] `.docs/deviations.md` D-27 (keys, `start.add` text, list-read loading/failure, ordering ties); EXPERIENCE.md › Microcopy rows; `README.md` Start bullet.

**Acceptance Criteria:**
- Given Consent decided and stored Notes, when the app opens or I activate the brand link, then 'Dine notater' shows with focus on its `h1` and the rows in the stated order.
- Given keyboard only at 1280 and 320 px, when I Tab through 'Dine notater', then each row is one Tab stop with a visible focus ring around the row, and axe finds no serious/critical violation.

## Carried items

Searched `deferred-work.md`, open `issues.md` items, open sprint-status `action_items` for "3.1", "Story 3.1", "Epic 3", FR-25, FR-11, UX-DR29, "Dine notater", `lastPractisedAt`.
- `sprint-status.yaml › epic-2-retro-item-16` (extract shared route-page loading and copied e2e helpers when Epic 3 adds its next route page and e2e spec): not triggered. 3.1 adds no route page and no e2e spec (its tests go in `notat.spec.ts` and `round.spec.ts`). Deferred again to the first story that adds a route page (currently Story 4.3 Arkiv, `/arkiv`); update the item's action text.
- `epic-2-retro-item-13` (F1, 3.3) and `item-14` (F2, 3.5), `deferred-work.md` entries for 3.2, 3.5, FR-4 retry bypass: name other stories; not carried.

## Implementation Notes

- An unparseable `lastPractisedAt` sorts as the oldest practised Note (after every valid one, before never practised); the label still reads "i dag". Recorded in D-27.
- The two Start branches render `Screen` under different keys, so a list that empties or fills while Start is open remounts it and focuses the new `h1`.
- No existing e2e returned to `/` after storing a Note, so none of the `start.empty` assertions needed changing.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-29): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG). Full suite before patches: Vitest 645, pytest 173, Playwright 161 green.

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| VG1 | No `sortNotes` test feeds an unparseable `lastPractisedAt`; dropping the NaN guard breaks D-27's order unnoticed | low | Real: every sort test uses valid ISO or `null`; the schema allows any string. One `it`. | patch |
| EC1 | `localDay` rounds local-midnight ms ÷ day; where the offset at midnight reaches ±12 h (NZ DST) two days collide, "i går" reads "i dag" | low | Real at +12 → +13 (x.5 and x+1.46 both round to x+1). Direct fix: `Date.UTC` of the local date parts, exact. | patch |
| EC2 | Empty `title` gives a row link with no accessible name | low | `noteTitle` never returns "" for an accepted file (an extension is required and an extension-only name keeps the name); only a hand-made record could. Fix adds a fallback branch. | reject |
| BH1 | Start blank forever if `listNotes` rejects or `indexedDB.open` hangs on `blocked` | false | `withDb` catches every error and resolves `FAILED` (→ empty state); `DB_VERSION` is 1 and every helper closes its connection, so no upgrade can be blocked. | reject |
| BH2 | List read only on mount; stale after 'Tilbake til start' from Genererer or a write in another tab | low | Back from Genererer stores nothing (failures and `err.demoOnly` save nothing; a success navigates to Notatoversikt). Another tab is rare and the brand link rereads. Fix needs a refresh trigger. | reject |
| BH3 | e2e "yesterday" = now − 24 h lands on the same day late on a 25-hour DST day | low | Real for local runs in that hour (CI runs UTC). Direct fix with `setDate`. | patch |
| BH4 | No unit test across a DST boundary | low | After EC1's fix the day number is exact (no rounding); a DST test needs a fixed `TZ` in the Vitest config. | reject |
| BH5 | Demo switch flipped without remount untested; no e2e with Demo Mode on | false | The switch lives in Innstillinger, so flipping always remounts Start; `page.test.tsx` renders with `demoMode: true` and asserts only the `demo:` Note. | reject |
| BH6 | Focus-ring e2e checks `::after` outline, not its placement round the row | low | Manual check 1 covers it; a geometry assertion adds complexity. | reject |
| BH7 | Truncated titles unreadable on touch (only `title`) | low | Per the UX contract (DESIGN.md › Note row, EXPERIENCE.md › truncated titles); a change is a design decision. Raised as an open point. | reject |
| BH8 | Future row controls will sit under the `::after` overlay | false | Nothing sits there in 3.1; DESIGN.md › Note row already prescribes `position: relative; z-index` for them. | reject |
| BH9 | Spec `in-review` vs sprint-status `in-progress` | false | Sprint-status moves to `review` at step 5, as in 2.5 (BH1). | reject |
| BH10 | `round.spec.ts` copies two locators and adds an ungrouped test despite item-16 | low | Two selectors; item-16 is deferred to 4.3 with the grouping. | reject |
| BH11 | `lastPractisedAt` can move backwards when two tabs complete Rounds out of order | low | Needs two tabs on one Note completing in reverse order; fix adds a compare branch. | reject |
| BH12 | 'Legg til et notat' `<section>` has no `aria-labelledby` | low | An unnamed `section` has no region role, which is correct; heading navigation reaches the `h2`; axe clean. | reject |
| BH13 | A failed list read looks like "ingen ennå" | low | Decided in the spec (storage errors are Story 3.7, `storage.unavailable`). | reject |
| BH14a | Seeded demo Note's `currentCacheKey` lacks `demo:` | low | Real inconsistency with app-written demo records; direct fix. | patch |
| BH14b | Code Map line number stale; 320 px manual check omits 'Mer' | low | Fix edits this build's spec. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck).

**Manual checks:**
- 'Dine notater' with 3 seeded Notes at 1280 px, keyboard: skip link → brand → 'Innstillinger' → row 1 → row 2 → row 3 → drop zone 'velg fil' → 'Prøv demomodus'; focus ring around the whole row; Enter opens Notatoversikt with focus on its `h1`.
- Same at 320 px: no horizontal scroll, long title truncated with ellipsis and full title on hover, rows ≥ 44 px tall.
- Empty DB: "Dine notater: ingen ennå" as `h1`, no 'Legg til et notat'.
- Complete a Round, press the brand link: the Note is first with "Sist øvd i dag".
