---
title: 'Epic-3 retro item 17: make the per-Note reset consistent'
type: 'bugfix'
created: '2026-12-01'
status: 'done'
baseline_commit: 'c3e06d6659ad930015ec5eadd0b3c27cb87326d3'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** D-32 says a Note is reset when any of its records is unreadable, but five paths apply that rule differently (epic-3 retro F1 a–e): a just-generated Study Set can be wiped on the next Start, an invalid child row is hidden on Notatoversikt and wiped later, `startRound` counts and re-puts unparsed Rounds, a Note with a missing current set is never reset, and `storage.reset` can show with no visible change. A record with a newer `schemaVersion` is reset, so older code deletes newer data, and Story 4.5 (import) is the first path that can bring such records in.

**Approach:** One rule in `web/storage/reset.ts`, used by every path: a Note with any newer-version record is *skipped* (left alone); otherwise a Note with any unreadable record, or a missing current Study Set, is *reset*. Writers drop or ignore invalid rows instead of keeping them, and the reset count follows the list the user sees.

## Boundaries & Constraints

**Always:** "Newer" means an object whose `schemaVersion` is an integer above `RECORD_SCHEMA_VERSION`; skip wins over reset for the whole Note. A skipped Note is not listed, not reset, and not written by `saveGeneratedNote` (the save fails, nothing written). Every read still goes through `parseRecord` (migration, then Zod). All writes stay one transaction each.

**Never:** No `schemaVersion` or `DB_VERSION` bump, no new Microcopy key, no change to `recordAnswer`, `reopenStoredNote` or the Round/Resultat routes, no locking across tabs.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Save over invalid child | valid Note + invalid Round/progress/set row | rows dropped in the save transaction; next `listNotes` resets nothing | abort → nothing changes |
| Save over newer Note | any record of the Note has `schemaVersion` 2 | not ok (`err.generation`), nothing written | — |
| startRound siblings | one valid `active`, one invalid, one v0 Round with a registered 0→1 step | `number` = valid+migrated count + 1; valid and migrated active Rounds put as `abandoned` (migrated shape); invalid row untouched | — |
| Notatoversikt, invalid child | valid Note + set, invalid progress row | Note reset, `storage.reset` heading | reset read fails → `note.missing` |
| Missing current set | valid Note, no row at `currentCacheKey` | reset on Start sweep and on Notatoversikt | — |
| Newer record | Note or any child row newer | not listed, not reset; Notatoversikt shows `note.missing` | — |
| Reset count | swept: 1 live, 1 demo, 1 archived live | Start in live mode counts 1; Demo Mode counts 1 | delete fails → count 0, Notes left out |

</frozen-after-approval>

## Code Map

- `web/storage/reset.ts` -- `invalidNoteHashes` (only checks a present set), `deleteNotes`, `resetNoteIfInvalid` (returns boolean). The rule lives here.
- `web/storage/records.ts` -- `parseRecord`, `RECORD_SCHEMA_VERSION`, `CHILD_STORES`; add an `isNewerRecord(row)` helper here.
- `web/storage/migrate.ts` -- `MIGRATIONS` is a mutable registry; tests may add `rounds: {0: step}` and restore it.
- `web/storage/db.ts` -- `saveGeneratedNote` (l.59: valid-Note branch keeps invalid rows), `listNotes` (l.174: `reset` counts both modes and archived), `startRound` (l.272: raw `noteRounds`, l.312–317).
- `web/app/notat/[noteHash]/page.tsx` -- `loadRecords` + `resetNoteIfInvalid` only after a failed load (l.71–80).
- `web/app/page.tsx` -- `setResetCount(result.value.reset)` (l.88–91), mode from `settings.demoMode`.
- `web/core/ids.ts` -- `isDemoKey` for mode of a Note Hash.
- `web/storage/db.test.ts` -- "robust storage (Story 3.7)" (l.1448), "startRound" (l.253), "listNotes" (l.1256). Seed raw rows like the existing 3.7 tests.

## Tasks & Acceptance

**Execution:**
- [x] `web/storage/records.ts` -- add `isNewerRecord(row: unknown): boolean` -- one definition of "newer".
- [x] `web/storage/reset.ts` -- `invalidNoteHashes` returns `{ reset, skipped }`: skipped = Notes with any newer row (Note, current set, or child with its `noteHash`); reset = the rest with an invalid row or a valid Note whose current set is missing or invalid. `resetNoteIfInvalid` resolves to `"reset" | "skipped" | "kept"` (missing Note → `"kept"`) -- one rule for every path.
- [x] `web/storage/db.ts` -- `saveGeneratedNote`: run the reset rule on the Note's rows inside its transaction; skipped → throw (not ok); otherwise delete every invalid set/progress/round row in both branches. `startRound`: parse sibling Rounds; count and abandon only parsed ones, putting the parsed record. `listNotes`: leave skipped and reset Notes out; `reset` becomes the swept Note Hashes whose raw Note row is not `archived: true` (`string[]`); update doc comments -- F1 a, c, d, e.
- [x] `web/app/notat/[noteHash]/page.tsx` -- call `resetNoteIfInvalid` first: `"reset"` → reset state, `"skipped"` → missing, `"kept"` → `loadRecords` (null → missing) -- F1 b.
- [x] `web/app/page.tsx` -- count `reset` hashes where `isDemoKey(hash) === (settings.demoMode === true)` -- F1 e.
- [x] `web/storage/db.test.ts` -- one test per matrix row, plus `listNotes` delete failure (non-quota → Notes left out, `reset` empty; quota → falls back to memory) and update existing `resetNoteIfInvalid`/`reset` assertions -- retro V2, V3.
- [x] `.docs/deviations.md` -- new row D-35: newer `schemaVersion` skipped, missing current set resets, mode-scoped count; mark D-32's newer-version sentence superseded -- keep the record true.

**Acceptance Criteria:**
- Given the full test suite, when it runs, then every pre-existing test passes with only the `resetNoteIfInvalid` return type and `reset` shape assertions changed.
- Given a Note that `listNotes` keeps, when Notatoversikt opens it, then it is not reset there either (and the reverse).

## Carried items

- `sprint-status.yaml › epic-3-retro-item-17` (open): this spec. Close on done.
- `deferred-work.md` (Story 3.7, BH1/EC4): newer `schemaVersion` skipped, not reset. Carried: matrix rows "Save over newer Note", "Newer record". Remove on done.
- `deferred-work.md` (item-17 split entry): this spec. Remove on done.
- `issues.md` 2026-11-30 epic-3-retrospektiv (items 17…22) and 2026-12-01 retro3-tiltak-20 (item-17 own spec): tick on done.
- `issues.md` 2026-11-30 open question "nyere schemaVersion hoppes over nå eller ved første bump": answered by retro action 1 (now). Tick the part on done.

## Implementation Notes

- The rule is `invalidNoteHashes` → `{ reset, skipped }` in `web/storage/reset.ts`; `isNewerRecord` in `records.ts`. The current Study Set is looked up by the Note row's raw `currentCacheKey`, so a newer current set also skips an unreadable Note.
- `saveGeneratedNote` runs the rule on the Note's rows in its own transaction (it also blocks when only a child row of a Note with no Note record is newer). In the valid-Note branch an invalid progress row is now deleted even for a kept concept.
- `NoteList.reset` is `string[]`: swept hashes that have a Note row not `archived: true` (an orphan row is deleted, not listed, as before). Start filters by `isDemoKey(hash) === (settings.demoMode === true)` at render, like `notesForMode`.
- `NoteListEntry.concepts` keeps `| null` in its type, though a listed Note now always has a valid set.
- Pre-existing tests changed beyond the return-type and `reset`-shape assertions, because the frozen rule contradicts them: (1) `db.test.ts` "unknown schemaVersion" now uses 0 (no step) instead of 99, since 99 is newer and skipped; (2) `listNotes` tests that stored Notes without a Study Set now seed one, and the "missing Study Set gives concepts: null" test now expects a reset; (3) the two `saveGeneratedNote` tests "invalid row for a kept concept is left as is" and "an invalid Round row of the Note is left as is" now expect the rows deleted. In e2e, Notes seeded without a set now get `emptyStudySet` (new helper in `e2e/seed.ts`, no concepts → same meta), `storage.spec` uses `schemaVersion: 0`, and `notat.spec` "Study Set missing" now expects `storage.reset`. `round.spec` "a failed progress read shows every chip 'ny'" now fails only the single-store progress read: the reset check reads `conceptProgress` too, and a failed reset read shows `note.missing` (matrix row).

## Spec Change Log

## Review Triage Log

Pass 1: Blind Hunter, Edge Case Hunter, Verification Gap (no gaps; one other finding).

- BH/ECH/VG: `startRound`, `recordAnswer` and `reopenStoredNote` still read and write the v1 rows of a skipped Note, so D-35's "left alone" overstates the change: low, real. Unreachable before a `schemaVersion` bump (no newer record can exist); the intent's Never keeps `recordAnswer`, `reopenStoredNote` and the Round/Resultat routes out. Patched D-35 wording; deferred the guard to the first bump (deferred-work.md).
- BH: no test for `saveGeneratedNote` finding a newer current set by `currentCacheKey` (set with another `noteHash`): low, real. Patched (test case).
- BH/ECH: Acceptance Criterion 1 ("only return type and `reset` shape assertions changed") does not hold: low, real, but its fix is a spec edit, so rejected. The extra test changes follow from the frozen matrix (missing set resets, newer skipped) and are listed under Implementation Notes.
- BH/ECH: Notatoversikt now runs the reset check on every open, and the read and the delete are two transactions (another tab could save in between): low, rejected. Same two-transaction shape as `listNotes` since 3.7; a reset still needs an invalid record, so the extra exposure is only the new invalid-child case; one readwrite transaction per open is added complexity for a cross-tab race AD-21 accepts (last write wins).
- ECH: `kept` verdict and `loadRecords` are separate transactions: low, rejected. A row changing in between is a cross-tab race; the next open applies the rule again.
- BH/ECH: `startRound` `number` ignores invalid and newer Rounds and may repeat a stored number: false against intent. The matrix fixes `number` = valid + migrated + 1; an invalid row resets the Note on the next sweep.
- ECH: `saveGeneratedNote` does not check a newer row at `set.cacheKey` with another `noteHash`: false. A cache key starts with its own Note Hash, so another Note cannot own that key.
- ECH: Start filters reset hashes by the mode at render; a mode switch while Start is mounted could announce the other mode's reset: low, rejected. Demo Mode is switched on Innstillinger/Demovelger, so Start remounts and reads the list again.
- ECH: `resetNoteIfInvalid` returns `kept` for a missing Note with invalid orphan rows, while `listNotes` deletes them: low, rejected. Both show the same thing (Notatoversikt `note.missing`, no list row, no count); the orphans go on the next Start.
- BH: a reset in the other mode is never announced: false. Matrix row "Reset count" and manual check 3 make this the intended behaviour.
- BH: a blocked save surfaces as a generic `err.generation` with no UI test: low, rejected. The frozen Always names this outcome; no newer record can exist before a bump.
- BH: no table test running `listNotes` and `resetNoteIfInvalid` on the same states (AC 2): false. The "newer record", "missing current set" and "invalid child" tests run both paths on the same seeded state.
- BH: `round.spec` patch keys on a single-store transaction: low, rejected. The test comment names the coupling; a test hook adds surface for one e2e.
- BH: `emptyStudySet` hard-codes `model`/`promptVersion`: false. No validation compares the set's metadata with its key.
- BH: new e2e assert uses a literal `storage.reset` string, imports out of order: low, rejected. The adjacent 3.7 test (`notat.spec.ts:363`) uses the same literal; cosmetic.
- BH: `NoteListEntry.concepts` keeps `| null`: low, rejected. Noted in Implementation Notes; narrowing the type touches Start and readiness outside this fix.
- BH: D-35 marked `done` while docs are not updated; carried items not closed: false. `done` in deviations.md marks the decision (D-34 is `done` with docs pending, Story 5.3); carried items close at step 5.
- VG (other): `reopenStoredNote` un-archives a skipped Note and sends the user to `note.missing`: grouped with the first row (deferred).

## Verification

**Commands:**
- `docker compose --profile test build` then `docker compose run --rm test` -- expected: Vitest, pytest and Playwright pass; Vitest count rises by the new tests.
- `docker compose run --rm test sh -c "cd web && npx tsc --noEmit"` -- expected: no errors.

**Manual checks:**
- After `docker compose up -d --build proxy web`: in DevTools › IndexedDB `torsa`, edit one `conceptProgress` row of a stored Note to `state: "x"`, open its Notatoversikt → `storage.reset` heading; Start then shows no `storage.reset` line. Tab order and focus on that screen unchanged at 320 px.
- Set a Note's `schemaVersion` to 2, reload Start → Note not listed, no `storage.reset`; open its URL → `note.missing`; set it back to 1 → Note listed again.
- In Demo Mode, corrupt a live Note's row and reload Start → no `storage.reset` line, and the live Note is gone when switching to live (the reset is announced only in the mode it belongs to, on the load that swept it).
