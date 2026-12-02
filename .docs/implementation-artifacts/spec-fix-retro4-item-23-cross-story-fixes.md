---
title: 'Epic-4 retro item 23: cross-story fixes (import vs Arkiv, Round checks on import, deleted Round, same-row race)'
type: 'bugfix'
created: '2026-12-02'
status: 'done'
baseline_commit: '845c62ad27d6f3b4ab3dd70610479fe61c5576c1'
route: 'dispatch'
review_loop_iteration: 1
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The epic-4 retro (`epic-4-retro-2026-12-02.md`, F1–F4, V2; action `epic-4-retro-item-23`) found defects where two Epic 4 stories meet: import ignores Arkiv (archived Notes cannot be exported, an import can land invisibly or silently un-archive); import trusts a Round's own copies and `roundId`; a Round deleted in another tab leaves the Round screen in `err.generation` forever; and an importance change plus archive on the same row announce "nummer 0" and let 'Angre' restore a stale level. The round-trip tests use only default user fields, so they would not catch a dropped field.

**Approach:** One fix PR (Tor, 2026-12-02), one targeted change per finding, each with a test.

## Boundaries & Constraints

**Always:**
- F1 (Tor's rule): `importNote` writes the Note with `archived: false`, so an imported Note always lands in 'Dine notater'. `importanceLevel` and `lastPractisedAt` come from the file. The export picker lists archived Notes too: non-archived first, then archived, each group in 'Dine notater' order (`sortNotes`). Recorded as D-41, which amends D-37.
- F2: `parseImport` checks every Round (Tor, 2026-12-02: by status, decision A after review pass 1). An `active` Round must belong to the file's Study Set: its `cacheKey` equals the set's; every `itemIds` entry is an item of the set; when it has `quizQuestions`, each entry deep-equals the set's question with the same ID, and they are exactly the Round's quiz item IDs in item order; `optionOrder` has exactly those quiz IDs as keys, each a permutation of `0…3` (a replace always abandons active Rounds, so a legitimate file passes). A Round that is not `active`, whatever its `cacheKey`, is history: a Study Set replace keeps it with copies and Items of the set it was composed from, under a new key or the same key (`cacheKey` = Note Hash + prompt version + model). Each of its `quizQuestions` entries must pass `quoteCheck` against the file's Passages, have four non-empty options and `correctIndex` 0–3; `optionOrder` must have one permutation of `0…3` per quiz item ID (`.qq{n}`). `importNote` aborts (nothing written) when any file `roundId` is stored under another Note Hash.
- F3: in `leftElsewhere`, a Round that is no longer stored counts as left: the screen replaces to Notatoversikt. An unreadable store or an invalid row still counts as active (`err.generation` and retry).
- F4: one shared in-flight guard per row (a set of Note Hashes) covers archive, 'Angre' and importance. While a row has a write in flight, the other two actions on that row do nothing. The global archive guard stays (focus and toast assume one removal at a time). `importance.changed` is not announced when the row is no longer listed. 'Angre' puts back the level stored at restore time, not the one captured at archive time.

**Never:**
- New Microcopy keys or a label for archived Notes in the picker.
- A `schemaVersion` bump or a change to the export format.
- Fixing F5–F12, V1 or V3 here.
- Changing `NoteOverview`'s 'Fortsett' re-read (retro-3 item 19 BH1 stays rejected).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Import over archived Note | Stored Note archived, level 1; file has level 3 | Note in 'Dine notater', level 3, `import.done` | N/A |
| File with `archived: true` | Valid file | Imported as `archived: false`, picker selects it | N/A |
| Export archived | Only archived Notes stored | Picker lists them; 'Eksporter' works | N/A |
| Tampered active Round copy | active Round, `quizQuestions[0].correctIndex` changed | `import.invalid`, nothing written | N/A |
| Bad `optionOrder` | `[0,0,1,2]` or a key not in the Round | `import.invalid` | N/A |
| History after same-key replace | Exported after a same-key regenerate; complete Round with copies of the old set | Imports; the Round keeps its copies | Copy quote not in the Passages → `import.invalid` |
| Foreign `roundId` | File Round ID = a stored Round of Note B | `import.invalid`, both Notes unchanged | N/A |
| Round deleted elsewhere | Tab A mid-Round; tab B 'Slett for godt' or import; tab A answers | Tab A replaces to the Note path | Unreadable store → retry as before |
| Same-row race | Level write pending; press 'Arkiver' on that row | Archive does nothing; level change announced | N/A |

</frozen-after-approval>

## Code Map

- `web/core/exportFile.ts:175-215` -- `parseImport`; add a `roundsMatch(rounds, studySet, passages)` check after `reverifies`. Reuse `sameStrings`, `QUIZ_OPTIONS`; `quoteCheck` from `core/verifyStudySet.ts:26` (option A). Generic `R` needs the Round fields: tighten to `R extends Child & Pick<Round, …>`.
- `web/storage/records.ts:83-108` -- `RoundRecordSchema` (`optionOrder`, optional `quizQuestions`, `panic`). Do not change.
- `web/core/round.ts:192-235` -- `buildComposition`: what a valid Round looks like (cards, then one question per concept; `optionOrder` per quiz ID).
- `web/storage/db.ts:685-706` -- `importNote`; put `{ ...records.note, archived: false }`; before deletes, `get` each file `roundId` and throw when its `noteHash` ≠ `hash`.
- `web/storage/db.ts:373-378` -- `readRound`. Add `readRoundStatus(roundId)`: ok `"missing"` when the row is absent, ok status when valid, not ok otherwise.
- `web/storage/db.ts:550-570` -- `setArchived`; return the written `NoteRecord` (callers check only `.ok`: `app/page.tsx`, `app/arkiv/page.tsx:82`).
- `web/components/Round/Round.tsx:211-223` -- `leftElsewhere`; use `readRoundStatus`.
- `web/app/page.tsx:112-117, 269-316` -- `archiving`, `ranking`, `archive`, `undoArchive`, `changeImportance`. Replace `ranking` with the per-row set; `undoArchive` keeps the returned record's `importanceLevel`; skip the status when `place === 0`.
- `web/components/StorageSettings/StorageSettings.tsx:33-49` -- `useExportableNotes`: entries then `archived`, Demo keys filtered; update the doc comment.
- Tests: `web/core/exportFile.test.ts`, `web/storage/db.test.ts` (fixtures at 82-93; round trips around 1876-1891, 1955, 2186-2201), `web/components/Round/Round.test.tsx`, `web/app/page.test.tsx` (772: different-row case), `StorageSettings` test, `e2e/storage.spec.ts:283`.

## Tasks & Acceptance

**Execution:**
- [x] `web/core/exportFile.ts` + test -- F2 Round checks; one rejecting test per rule, a passing file with a complete Round of an earlier set (old key, and same key with differing copies), a rejected old-key `active` Round, and a rejected history copy with a quote not in the Passages. In `db.test.ts`: save, store a complete Round with copies, replace the set under the same key with changed questions, export, then `parseImportFile` → ok.
- [x] `web/storage/db.ts` + `db.test.ts` -- F1 `archived: false`; foreign `roundId` refusal; `readRoundStatus`; `setArchived` returns the record. V2: round-trip and archive/restore fixtures with `importanceLevel` 1 or 3, non-null `lastPractisedAt` and an active `panic` Round, asserting each field survives.
- [x] `web/components/StorageSettings/StorageSettings.tsx` + test -- picker lists archived Notes after the others.
- [x] `web/components/Round/Round.tsx` + test -- F3.
- [x] `web/app/page.tsx` + `page.test.tsx` -- F4: same-row archive during a level write does nothing; no announcement for a gone row; 'Angre' shows the stored level.
- [x] `e2e/storage.spec.ts` -- import over an archived Note lands in 'Dine notater' with the file's level; V2 fields in the round trip.
- [x] `.docs/deviations.md` -- D-41 (amends D-37: import un-archives, picker lists archived Notes, Round checks on import).

**Acceptance Criteria:**
- Given the full Docker suite, when it runs, then it is green with no new `page.waitForTimeout`.
- Given `importNote` is aborted for any reason, then every store is unchanged.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open `action_items` for "item-23", "epic-4", F1–F5, V2, V3, FR-22, "import", "Arkiv", "importance", "leftElsewhere".
- `sprint-status.yaml › epic-4-retro-item-23` and `issues.md` 2026-12-02 epic-4-retrospektiv (fix-PR line): this spec. Close both when done.
- `issues.md` 2026-12-02 V3 (`shell.spec.ts:61`): proposed but not chosen in the retro; not carried.
- `deferred-work.md › spec-4-3` (`setArchived` and D-35) and retro F5 (`setImportanceLevel`): deferred to the first `schemaVersion` bump; not carried.

## Implementation Notes

- Code v1 was stashed at loopback 1 and re-applied for v2 (Spec Change Log); v2 adapts F2 to the status rule and carries the pass-1 patches. Pass-2 patches applied after review.
- F4: `ranking` is replaced by `rowBusy` (Set of Note Hashes); level writes on different rows may now run at once (recorded in D-41). After a level write `storedRef` is updated before the announced place is computed.
- `setArchived` now returns the written `NoteRecord`; 'Angre' uses it whole.
- Final run: `docker compose --profile test build && docker compose run --rm test` → Vitest 1104, pytest 221, Playwright 228 passed (6 flag-off skipped), rc 0. Earlier v2 runs hit the known flaky `shell.spec.ts:61` (retro V3, not in scope).
- Manual checks: not yet run; item 23 stays open in `sprint-status.yaml` until they are logged P/F.

## Spec Change Log

- **Loopback 1 (review pass 1, VG2, intent_gap).** Trigger: the frozen F2 rule checked every Round with the set's `cacheKey` strictly against the set, so after a same-key replace (regenerate with the same prompt and model) the app's own export failed with `import.invalid`. Amended: the frozen F2 rule now splits by status (Tor, decision A), plus one matrix row and the exportFile/db test task. Known-bad state avoided: a Note regenerated under the same key cannot be restored from its own export. KEEP (from code v1, `git stash` "retro4-item23 impl v1 (before intent-gap loopback)"; reuse it): F1 (`importNote` puts `archived: false`; picker = `sortNotes(entries)` then `sortNotes(archived)`, Demo filtered), the foreign-`roundId` check in `importNote`, `readRoundStatus` and its use in `leftElsewhere`, `setArchived` returning the written record, the `rowBusy` set in `page.tsx`, `deepEqual` / `optionOrderMatches` helpers, D-41, and all v1 tests (adapt the F2 ones to the status split). Also apply the pass-1 patches: (VG1) rework the "no announcement for a gone row" test in `page.test.tsx` so another row stays listed and the status region stays mounted, and assert its text is ""; (BH7) 'Angre' uses the whole returned record (`note: result.value`); (BH8) `app/arkiv/page.test.tsx` mock of `setArchived` returns a `NoteRecord`; (BH9) fix the header comment of `StorageSettings.test.tsx`; (BH14) re-wrap the `parseImport` doc comment; (BH12) add "Amended by D-41." to the D-37 row.

## Review Triage Log

Pass 1 (blind-hunter BH, edge-case ECH, verification-gap VG). Code v1 is kept in `git stash` "retro4-item23 impl v1 (before intent-gap loopback)".

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| VG2/VG-other | Same-key Study Set replace: complete/abandoned Rounds keep old copies and Items under the set's key, so the app's own export fails `roundsMatch` | high | `cacheKey` = `${noteHash}:${promptVersion}:${model}` (`core/ids.ts:27`); `saveGeneratedNote` replaces under the same key and keeps non-active Rounds (`db.test.ts:616`). The frozen F2 rule checks every same-key Round strictly against the set. | intent_gap |
| VG1 | The "no announcement for a gone row" test passes without the `place === 0` guard (Demo Mode empties the list, the status region unmounts) | medium | Pre-verified: `live()` is null and `?? ""` passes. | patch |
| BH7 | 'Angre' takes only `importanceLevel` from the stored record, the rest from the captured entry | low | `page.tsx` undoArchive; `result.value` is the whole written Note; direct correction. | patch |
| BH8 | `arkiv/page.test.tsx` mock still returns `StorageResult<void>` for `setArchived` | low | Lines 15, 75; direct correction. | patch |
| BH9 | `StorageSettings.test.tsx` header still says non-archived Notes only | low | Line 3; direct correction. | patch |
| BH14 | `parseImport` doc comment line far over the block's width | low | Direct correction. | patch |
| BH12 | D-41 `done` but AD-21 / EXPERIENCE.md not updated; D-37 has no pointer to D-41 | low | `done` means in the app, docs in Story 5.3 (legend); the D-37 back-pointer is a direct edit. | patch (D-37 pointer only) |
| BH1/ECH2 | `answers` not checked (unknown itemId, choice ≥ 4, complete with unanswered Items) | low | Only a hand-crafted file reaches it; the fix adds guards. | reject |
| BH2 | `conceptIds` not checked against Items or the set | low | Hand-crafted file only; adds a guard. | reject |
| BH3/ECH5/ECH6 | Duplicate `roundId`s or several `active` Rounds in one file | low | Hand-crafted file only; adds guards. | reject |
| BH4/ECH3 | Earlier-set copies: no `optionsUnique`, copy IDs not tied to `.qq` itemIds | low | Hand-crafted file only; quotes are still checked against the Note. | reject |
| BH5 | Earlier-set Round's `cacheKey` prefix not checked | low | Hand-crafted file only. | reject |
| ECH1 | Duplicate flashcard ID in a same-set Round's `itemIds` | low | Hand-crafted file only. | reject |
| BH6 | Foreign `roundId` returns `err.generation`, matrix says `import.invalid` | false | `StorageSettings.tsx:100-102` maps every `importNote` failure to `import.invalid`; the matrix describes the UI. | reject |
| BH10 | Spec names `Round.test.tsx`; the test is `RoundScreen.test.tsx` | low | Fix edits this spec. | reject |
| BH11 | Spec status and logs not finished | false | Review runs before close-out by design. | reject |
| BH13 | F3 only mock-tested, no two-tab e2e | low | Covered by a manual check; an e2e adds a test harness path. | reject |
| ECH4 | Earlier-set Round with `.qq` Items and no copy (pre-3.3) accepted | false | Such a Round's Resultat already fails locally (`itemsResolve` against the replaced set); import does not make it worse. | reject |
| ECH7 | `rowBusy` stays set if `setArchived` / `setImportanceLevel` reject | false | `withDb` → `runOn` catches every error and returns a result (`connection.ts:84-96`); they never reject. | reject |
| ECH8 | Tab B imports the same `roundId` still `active` with other answers; tab A retries forever | low | Needs an import of an older export of the same Note mid-Round in another tab; F3 targets a missing Round. Fix adds a comparison branch. | reject |
| ECH9 | Memory fallback makes `readRoundStatus` return `missing` instead of retry | low | After `openDb` fails the memory DB has no Round, so retry could never succeed either; leaving is no worse. | reject |

Pass 2 (after loopback 1; BH, ECH, VG). VG: no verification gaps.

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| ECH1 | `withCopy` spreads `QQ1_COPY` shallowly; the `options[0] = "Z"` case mutates the shared array, so later cases are rejected for the wrong reason | medium | `exportFile.test.ts:248, 291-304`. | patch |
| ECH2 | The `hint` case passes vacuously: `QuizQuestionSchema` is `z.object` and strips the field | low | `records.ts:29`; direct deletion. | patch |
| ECH3/BH4 | A corrupt stored Round under the same ID without a string `noteHash` counts as foreign, so the Note can never be imported | low | `db.ts` importNote check; direct correction of the condition. | patch |
| BH1 | Two level writes on different rows resolving before a re-render announce a place from a stale `storedRef` | low | Caused by dropping the global guard; one-line ref update. | patch |
| BH2 | D-41 does not record that level writes on different rows may run at once | low | Direct doc edit. | patch |
| BH3 | No test runs a real `startRound` Round with a copy through export and import | low | Copy and set both pass `QuizQuestionSchema`, so `deepEqual` should hold; a direct test addition. | patch |
| BH5 | D-37/D-41 do not say the file's `archived` is ignored | false | D-41: "Import writes the Note with `archived: false`"; D-37 now says "Amended by D-41". | reject |
| BH6 | 'Angre' keeps concepts/progress captured at archive time | low | Only when another tab changes the set while the toast shows; was already so before; the fix needs a reload. | reject |
| BH7 | No feedback on a busy row; test does not assert the select keeps its old value | low | Millisecond window; same as the earlier global guards. | reject |
| BH8 | Spec names `Round.test.tsx`; Implementation Notes empty | low | carried BH10 (fix edits this spec); notes are written at close-out. | reject |
| BH9 | `ExportRecords` and friends still default `R` to `Child` | low | No caller passes Rounds through the default; no named divergence. | reject |
| BH10 | Test mocks fall back to another Note (`?? a`) for an unknown hash | low | Test hygiene; no wrong-hash call exists. | reject |
| BH11 | e2e does not check picker order or `lastPractisedAt` after import over an archived Note | low | Order covered in `StorageSettings.test.tsx`; `lastPractisedAt` in the V2 round trip. | reject |
| BH12 | `readRoundStatus` untested for `complete` / `abandoned` / memory fallback | low | Direct mapping of the parsed status. | reject |
| BH13 | F3/F4 tested with mocks only; F4 "row gone" via Demo Mode | low | carried BH13 (manual check covers two tabs). | reject |
| ECH4 | A Round row newer than this code makes `readRoundStatus` fail, so the screen retries forever | low | Reachable only after a `schemaVersion` bump; same as `readRound` before. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck).

**Manual checks:**
- Innstillinger › Lagring at 1280 px: with one archived and one active Note, Tab to the picker; both titles listed, active first; export the archived one, archive nothing, import it: `import.done`, the Note shows in 'Dine notater' with the file's level.
- Same at 320 px: no horizontal scroll, picker and buttons ≥ 44 px.
- Two tabs on one Note: tab A mid-Round, tab B Arkiv › 'Slett for godt'. In tab A, answer: it goes to Notatoversikt (`note.missing`), no endless retry.
- 'Dine notater': change a level, then archive that row and press 'Angre' with the keyboard: the row returns with the new level, the title is focused.
