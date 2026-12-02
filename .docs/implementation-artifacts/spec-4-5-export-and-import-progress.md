---
title: 'Story 4.5: Export and import progress'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: 'f8fdc66f4bdc61d9bc618e2d394cb2f4b6315ed0'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Progress lives only in this browser's IndexedDB. When the browser deletes site data (the risk `storage.warning` already names), or the student changes computer, their Study Set and Mastery are lost. FR-22 (Should) asks for a per-Note export file and an import.

**Approach:** Innstillinger › Lagring gets a Note picker with 'Eksporter' and a file-import control, behind `features.exportImport`. Export writes one Note's four record types as `torsa-export` JSON. Import validates the file in a pure `core/` function, then replaces that Note's records in one storage transaction.

## Boundaries & Constraints

**Always:**
- File shape `{format: "torsa-export", exportVersion: 1, note, studySet, conceptProgress, rounds}`. `studySet` is the stored `VerifiedStudySet` record. File name is the Note title with characters invalid in file names replaced, plus `.json`.
- Import rejects with `import.invalid` (and writes nothing) when any of these hold: not JSON, or `format` or `exportVersion` is wrong; a record fails its Zod schema (`records.ts`, `schemaVersion` 1); `noteHash(note.passages)` ≠ `note.noteHash`; `studySet.cacheKey` ≠ `note.currentCacheKey`, or ≠ `cacheKey(noteHash, promptVersion, model)`; any child record's `noteHash` ≠ the Note's; the Study Set fails the re-verify (below).
- Re-verify: map the Study Set back to a `RawStudySet` in its stored order and run `verifyStudySet`. It must pass the floors, keep every item (no Quote Check drop), and give the same concept IDs, names, ranks, `covered`, texts and quotes. Item IDs are compared by concept prefix only, and the file's item IDs are kept, because the stored IDs come from the original raw positions (Design Notes).
- Write: one readwrite transaction over all four stores. Delete every record with that Note Hash, then put the file's records. Any failure aborts the whole transaction, leaves the old records, and shows `import.invalid`.
- The Note picker lists non-archived, non-Demo Notes (`listNotes` + `isDemoKey`), in the order of 'Dine notater'.
- Microcopy (approved by Tor 2026-12-02): `export.note.name` "Notat", `export.button` "Eksporter", `export.empty` "Du har ingen notater å eksportere ennå.", `import.button` "Importer fil", `import.done` "{tittel} er importert." Recorded as D-37.
- An import over an existing Note replaces it without a confirmation dialog (decided by Tor 2026-12-02).
- `features.exportImport` false: Lagring shows only `storage.warning`, as today. Every test passes with the flag off and with it on. The flag is set `true` in the last commit.

**Never:**
- No Proxy call on export or import. No schema version bump or migration. No change to `saveGeneratedNote`, `verifyStudySet` or the record schemas.
- No import of Demo Notes (`demo:` keys) and no partial import. No progress merge: an import replaces.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Round trip | Export, delete the Note's records, import | Note, Study Set, Mastery and Rounds identical to before | N/A |
| Replace | Note already stored with other progress | Stored records replaced by the file's | N/A |
| Wrong format / version | `format: "x"` or `exportVersion: 2` | Rejected | `import.invalid`, nothing written |
| Hash mismatch | A Passage text edited | Rejected | `import.invalid` |
| Failed Quote Check | A quote edited so it no longer matches | Rejected | `import.invalid` |
| Demo key | `note.noteHash` starts with `demo:` | Rejected | `import.invalid` |
| Not JSON | Random bytes | Rejected | `import.invalid` |
| No Notes | Nothing to export | Picker and 'Eksporter' replaced by the empty text; import still offered | N/A |

</frozen-after-approval>

## Code Map

- `web/features.ts:9` -- `exportImport: false`. `web/core/tokens.test.ts:137` -- the `ON` set; add `"exportImport"` with the flag commit.
- `web/core/verifyStudySet.ts:44` -- `verifyStudySet(raw, passages)`; reuse, do not change. `web/core/ids.ts` -- `keyConceptId`, `cacheKey` :27, `isDemoKey` :42. `web/core/noteHash.ts:8` -- sync `noteHash(passages)`.
- `web/core/types.ts:42,71,91` -- `RawStudySet`, `VerifiedStudySet`, `Note`.
- `web/storage/records.ts` -- `NoteRecordSchema` :37, `StudySetRecordSchema` :51, `ConceptProgressRecordSchema` :74, `RoundRecordSchema` :83 (all `looseObject`, `schemaVersion` literal 1), `STORES` :15, `failure`/`abortQuietly` :148-181.
- `web/storage/db.ts:63` -- `saveGeneratedNote` shows the 4-store transaction pattern (`withDb`, `tx.done`, `Promise.all`, abort on catch). Add `exportNote(noteHash)` and `importNote(file)` beside it and re-export from the facade (:25-42). `web/storage/reset.ts:58` -- `deleteNotes` deletes by the `noteHash` index; reuse its loop inside the import transaction.
- `web/storage/memoryDb.ts:54` -- memory fallback must support the same transaction.
- `web/components/StorageSettings/StorageSettings.tsx` -- Lagring section (h2 `settings.storage.h2`, `storage.warning`); reuses `DemoSettings.module.css` row classes (`DemoSettings.tsx:22-43`). `web/app/innstillinger/page.tsx` renders it.
- `web/components/DropZone/DropZone.tsx:88` -- existing `input type="file"` pattern. No download helper exists: add one (Blob + `URL.createObjectURL` + temporary `<a download>`).
- `web/i18n/messages.ts:201-205` -- storage keys; `t` :210, `format` :215.
- `e2e/storage.spec.ts` -- Lagring e2e. `e2e/seed.ts` -- `seedNoteRecords` :55, `readStore` :98, `putRaw` :124, `axeBlocking` :161. Uploads use `setInputFiles({name, mimeType, buffer})`; downloads use `page.waitForEvent("download")`.
- `.docs/deviations.md` -- last D-36.

## Tasks & Acceptance

**Execution:**
- [x] `web/core/exportFile.ts` (+ `.test.ts`) -- pure `buildExport(records)` and `parseImport(text): {ok, records} | {ok:false}` with every check in Always; `exportFileName(title)`. Unit tests for each matrix rejection, a set whose stored item IDs have gaps (fc1, fc3) importing intact, and a tampered `correctIndex`.
- [x] `web/storage/db.ts` (+ `reset.ts`, `memoryDb.ts` if needed, `db.test.ts`) -- `exportNote(noteHash)` reads all four record types; `importNote(records)` replaces in one transaction. Tests: replace, abort leaves the old records, memory fallback.
- [x] `web/components/StorageSettings/StorageSettings.tsx` (+ test, CSS) -- picker, 'Eksporter', file input, polite status (`import.done` / `import.invalid`), empty text; nothing new when the flag is off.
- [x] `web/i18n/messages.ts` -- the five approved keys (Always), with a source comment (D-37).
- [x] `e2e/storage.spec.ts` -- `describe("Story 4.5")`: round trip through a real download and `setInputFiles`, comparing `readStore` before and after; one tampered file shows `import.invalid` and leaves the stores unchanged; axe on Lagring. No `waitForTimeout`.
- [x] `.docs/deviations.md` -- D-37: `rounds` added to the AD-21 export format; new Microcopy keys. Docs to update: architecture AD-21, EXPERIENCE.md.
- [x] `web/features.ts`, `web/core/tokens.test.ts` -- `exportImport: true`, last commit.

**Acceptance Criteria:**
- Given `features.exportImport` is true, when I open Innstillinger › Lagring, then I can pick a Note and export it, and choose a file to import.
- Given a valid import, when it finishes, then `import.done` is announced and 'Dine notater' shows the Note with its Readiness and last practised on the next visit.
- Given an invalid file, when I import it, then `import.invalid` is shown and every store is byte-for-byte unchanged.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open sprint-status `action_items` for "4.5", "Story 4.5", FR-22, "export", "eksport", "import", "Lagring", `storage.warning`.
- None found. `epic-3-retro-item-17` and `-20` named Story 4.5 as their deadline; both are `done`.

## Implementation Notes

- Commits on `story/4-5-export-and-import-progress`: `d7d54c9` (feature, flag off), `18f5169` (`exportImport: true`, last).
- `core/exportFile.ts` takes the record validators as arguments (`ImportValidators`), because `core/` may import only `./` modules; `storage/db.ts` › `parseImportFile` passes the `records.ts` schemas (no migration on import).
- Beyond the spec's re-verify: a Quiz Question must have exactly four non-empty options and `correctIndex` 0–3 (the Proxy contract, `schemas.py` › QuizQuestion). `verifyStudySet` does not check this, so a tampered out-of-range `correctIndex` would otherwise pass. Recorded in D-37.
- `storage/reset.ts`: the per-Note delete loop is extracted as `queueNoteDeletes`, shared by `deleteNotes` and `importNote`. `memoryDb.ts` needed no change.
- `import.invalid` was not yet in `messages.ts`; added verbatim from EXPERIENCE.md.
- Outside the Code Map: the old StorageSettings test moved out of `StorageNotice.test.tsx` into `StorageSettings.test.tsx` (its mock lacked `listNotes`); `e2e/consent.spec.ts` scopes one status locator to the Samtykke region, since Lagring now has its own status region.
- Known limits (not in scope): a failed export read shows nothing (no approved key); Innstillinger's `listNotes` may run the per-Note reset without showing `storage.reset`; an import deletes every record with the Note Hash, including newer-`schemaVersion` rows (replace by Tor's decision); a valid file with `archived: true` imports as archived and does not appear in the picker.
- Review pass 1 patches (`49c7e12`): `importNote` runs `invalidNoteHashes` on the stored rows first and aborts when the Note is skipped (D-35: a newer-`schemaVersion` row is never deleted by an import; the user sees `import.invalid`); `db.test.ts` covers that and `exportNote` leaving out a schema-invalid progress row and Round, with the export still importable.
- Manual checks (Tor, 2026-12-02, images rebuilt from the story branch): 1 Lagring at 1280 px P; 2 Lagring at 320 px P; 3 edited file gives import.invalid, 'Dine notater' unchanged P.
- Verified after the patches: `docker compose --profile test build && docker compose run --rm test` green (Vitest 939, pytest 221, Playwright 204 passed / 2 skipped, flag on).
- Verified (implementation run): Docker suite green with the flag on (Vitest 937, pytest 221, Playwright 204 passed / 2 skipped) and off (Playwright 203 / 3 skipped); `tsc --noEmit` green.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-12-02): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| VG1 | `exportNote` leaves out invalid progress rows and Rounds, but no test stores one | low | Gap filed with the tests read; without the filter one bad row would make the user's own export fail on import | patch |
| BH4 / EC4 | `importNote` deletes a Note's newer-`schemaVersion` rows, against D-35, whose reason names Story 4.5 import | low | `importNote` has no `invalidNoteHashes` check; `saveGeneratedNote` (`db.ts:93-99`) shows the one-line pattern | patch |
| BH1 / EC3 | A file Round whose `roundId` equals another Note's Round overwrites it | low | `roundId` is `crypto.randomUUID()` (`useStartRound.ts:12`); only a hand-edited file collides; fix adds a read and a branch per Round | reject |
| BH2 / EC1 / EC2 | Child IDs (Round `itemIds`, `conceptIds`, `optionOrder`; progress `keyConceptId`) not checked against the Study Set | low | Only a hand-edited file that still passes hash and re-verify; fix adds a set of guards | reject |
| BH3 | Duplicate active Rounds or keys in the file merge on `put` | low | Hand-edited files only; the export never writes duplicates | reject |
| BH5 | AD-21 and EXPERIENCE.md not updated though D-37 is `done` | false | Convention since D-32: the Docs to update column is done in Story 5.3; carried in `issues.md` like D-34 / D-36 | reject |
| BH6 | Rounds on an older `cacheKey` export without their set | false | A Note has one Study Set: `saveGeneratedNote` deletes every other set (`db.ts:103`); a complete Round keeps its own questions (epic-2 item 13) | reject |
| BH7 / EC5 | Export failure is silent; double click downloads twice; a throwing `downloadFile` is unhandled | low | Known limit (no approved key); `exportNote` is one read, a second file is harmless | reject |
| BH8 / EC7 | `exportFileName` ignores Windows reserved names and length | low | Title ≤ 80 code points; browsers rename reserved names on save | reject |
| BH9 / EC6 | No size limit before `file.text()` | low | Needs a mis-picked very large file; fix adds a limit and a branch | reject |
| BH10 | `sprint-status.yaml` says `in-progress` while the spec is `in-review` | false | The workflow syncs sprint status at the end (step 5) | reject |
| BH11 / EC9 | A valid file with `archived: true` imports invisibly | low | The picker never exports an archived Note and `archive` is off; only a hand-edited file; known limit | reject |
| BH12 | `importNote` trusts its input | low | Internal facade function; its one caller passes `parseImportFile` output | reject |
| BH13 | Test gaps: import with other Notes stored (e2e), repeat invalid file, `wordCount`, duplicate `passage.id` | low | Other Notes untouched is tested in `db.test.ts` (replace); the rest needs hand-edited files | reject |
| EC8 | `lastPractisedAt` may be any string | low | Hand-edited files only; same schema as stored records | reject |

## Design Notes

Stored item IDs come from raw positions (`flashcardId(id, i + 1)`), so a set whose generation dropped item 2 stores `fc1, fc3`. Re-running `verifyStudySet` on the exported items would renumber them `fc1, fc2`, and `conceptProgress` and Rounds would point at the wrong items. The re-verify therefore checks content and keeps the file's IDs. It still catches every tampered quote, option or floor breach.

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck, contract diff), with the flag on and off.

**Manual checks:**
(Rebuild first: `docker compose up -d --build proxy web`.)
- Innstillinger › Lagring at 1280 px: Tab reaches the Note picker, 'Eksporter', then 'Importer fil', each with a visible focus ring. Export saves `<title>.json`. Importing it announces `import.done`.
- Same section at 320 px: rows stack, no horizontal scroll, every control ≥ 44 px high.
- Import an edited file (change one quote): `import.invalid` shows, and 'Dine notater' is unchanged.
