---
title: 'Epic-3 retro item 20: split web/storage/db.ts and serialize memoryDb readwrite transactions'
type: 'refactor'
created: '2026-12-01'
status: 'done'
baseline_commit: '7eb9bbee54a1c3ad4c5f91eb4111bc2d69f57e35'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The epic-3 retro (`epic-3-retro-2026-11-30.md`, F8 and F6; action `epic-3-retro-item-20`) found that `web/storage/db.ts` grew to 800 lines. It now holds the schemas, the open/fallback switch, quota detection, the reset sweep and every record operation, and Stories 4.3 and 4.5 will add more. Separately, `memoryDb.ts`'s header says it keeps the transaction rules db.ts relies on, but overlapping `readwrite` transactions are not serialized, so read-modify-write paths can lose updates in fallback mode.

**Approach:** Move the record schemas and shared result helpers, the fallback switch (`withDb`/`useMemory`) and the reset sweep (`invalidNoteHashes`/`deleteNotes`/`resetNoteIfInvalid`) into their own modules. `db.ts` keeps the record operations and re-exports its current public surface, so no importer and no `vi.mock` changes. Serialize overlapping transactions in `memoryDb.ts` as IndexedDB does, so the header claim becomes true. No behaviour change in IndexedDB mode. Item 17 (reset consistency) follows in its own spec on top of the new `reset.ts`.

## Boundaries & Constraints

**Always:** `db.ts` exports exactly the same names as before. Existing tests in `db.test.ts` pass unchanged (imports from `./db` included). Imports point one way: `records` ← `connection` ← `reset` ← `db`, with no cycles. `web/storage/` remains the only code touching IndexedDB (ARCHITECTURE-SPINE rule).

**Never:** Change reset, list, save or Round behaviour (that is item 17). Move `listNotes`, `startRound` or `recordAnswer` out of `db.ts`. Edit importers outside `web/storage/` (except `migrate.ts`'s type import). Fix F6's other two gaps (a write in flight during the quota copy, no retry after an `openDb` rejection).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Overlapping readwrite | Two `readwrite` txs on the same store, each reads a counter then puts +1 | Final value is +2; the second sees the first's commit | N/A |
| Disjoint scopes | `readwrite` on `notes` and `readwrite` on `progress` | Neither waits for the other | N/A |
| Read after write | `readonly` created while an overlapping `readwrite` is pending | Reads the committed write | N/A |
| Earlier tx aborts | First `readwrite` aborts; second overlapping one is queued | Second runs on the unchanged data and commits | First's `done` rejects `AbortError` |
| Queued tx idle | Queued tx makes no request before its turn | It does not auto-commit before its turn, then commits empty | N/A |

</frozen-after-approval>

## Code Map

- `web/storage/db.ts:10-181` -- constants, `KEY_PATHS`, Zod schemas, record types, `TorsaDb`, `parseRecord`, `StorageResult`, `FAILED`/`QUOTA`/`isQuota`/`failure`, `openDb`. `:375-387` `abortQuietly`. `:409` `CHILD_STORES`. These go to `records.ts`, except `openDb`, which goes to `connection.ts`.
- `web/storage/db.ts:183-271` -- fallback: `Db`, `memory`, `listeners`, `isStorageUnavailable`, `subscribeStorage`, `__resetStorageForTests`, `useMemory`, `asDb`, `runOn`, `withDb`, `checkStorage`. These go to `connection.ts`.
- `web/storage/db.ts:411-459, 517-546` -- `invalidNoteHashes`, `deleteNotes`, `resetNoteIfInvalid`. These go to `reset.ts`. `listNotes` (`:461-515`) stays and imports the first two.
- `web/storage/db.ts` remainder -- `saveGeneratedNote`, `reopenStoredNote`, `readNote`, `NoteListEntry`/`NoteList`, `listNotes`, `readStudySet`, `readConceptProgress`, `validRows`, `readInterruptedRound`, `startRound`, `readRound`, the answer types, `recordAnswer`, `recordFlashcardMark`, `recordQuizAnswer`. All stay.
- `web/storage/migrate.ts:4` -- `import type { StoreName } from "./db"` becomes `./records`.
- `web/storage/memoryDb.ts:61-162` -- `transaction()`: auto-commit via `touch`, `request()` resolves on a microtask. The queue goes here. Header `:1-5`.
- `web/storage/memoryDb.test.ts` -- add the matrix cases. `web/storage/db.test.ts` -- untouched.
- 13 importers of `storage/db` in `web/app`, `web/components` -- untouched (8 `vi.mock` it).

## Tasks & Acceptance

**Execution:**
- [x] `web/storage/records.ts` -- new: constants, `KEY_PATHS`, schemas, record types, `TorsaDb`, `SCHEMAS`, `parseRecord`, `StorageResult`, `FAILED`, `QUOTA`, `failure`, `abortQuietly`, `CHILD_STORES` -- one dependency-free base.
- [x] `web/storage/connection.ts` -- new: `openDb`, `Db`, the fallback state and functions, `withDb`, `checkStorage`; header names F6's two remaining gaps as known limits -- the fallback switch in one place.
- [x] `web/storage/reset.ts` -- new: `invalidNoteHashes`, `deleteNotes`, `resetNoteIfInvalid` -- the target module for item 17.
- [x] `web/storage/db.ts` -- keep the record operations, import from the three modules, re-export every name it exported before; update its header comment -- unchanged public surface.
- [x] `web/storage/migrate.ts` -- type import from `./records`.
- [x] `web/storage/memoryDb.ts` -- queue a new transaction behind every earlier unfinished one whose scope overlaps and where either is `readwrite`; start its requests and auto-commit timer only when it is ready; keep the header claim, now true -- F6.
- [x] `web/storage/memoryDb.test.ts` -- one test per matrix row.
- [ ] `.docs/implementation-artifacts/sprint-status.yaml` -- `epic-3-retro-item-20` → `done` when merged.

**Acceptance Criteria:**
- Given the split, when `npm run typecheck` and the full Docker test run execute, then both pass, with `db.test.ts`, every component test and every e2e test unchanged.
- Given the old and the new `db.ts`, when their exported names are listed, then the lists are equal.
- Given the new modules, when imports are traced, then there is no cycle and only `db.ts` re-exports.
- Given `db.ts`, when counted, then it is under 500 lines.

## Carried items

- `issues.md` 2026-11-30 epic-3-retrospektiv (open): lists item 20 as remaining. Covered by this spec; update the item text when it is done (items 17, 18, 21 tracked separately).
- `epic-3-retro-2026-11-30.md` › F6 sub-gaps (a write in flight during the quota copy, no `openDb` retry): dropped. Action 4 names only the serialization or header fix; both are low and fallback-only. Recorded as known limits in `connection.ts`.
- `deferred-work.md` › `epic-3-retro-item-17` (added 2026-12-01): not carried; the next spec, built on `reset.ts`.
- Searched `deferred-work.md`, `issues.md` and `sprint-status.yaml` for `db.ts`, `memoryDb`, `withDb`, `F6`, `F8`: nothing else found.

## Design Notes

Queue in `memoryDb.ts`, as IndexedDB orders transactions. Keep a list of unfinished transactions. A new one computes `blockers`: earlier entries whose scope intersects its own and where either mode is `readwrite`. `ready = Promise.allSettled(blockers.map(b => b.done))`. `request()` returns `ready.then(read)`. The auto-commit `touch()` is first called when `ready` settles, not at creation, so a queued transaction cannot commit before its turn. On commit or abort, the entry leaves the list. The `db.get`/`count`/`getAllFromIndex` helpers go through `transaction()`, so they queue too.

## Verification

**Commands:**
- `docker compose --profile test build` then `docker compose run --rm test` -- expected: Vitest, pytest and Playwright all pass. The Vitest count is the old count plus the new memoryDb tests.
- `docker compose run --rm test sh -c "cd web && npx tsc --noEmit"` (or the image's equivalent) -- expected: no errors.
- `git show HEAD~:web/storage/db.ts | grep -oE "^export (async )?(function|const|type|interface) \w+"` vs the new `db.ts` exports -- expected: same names.

## Implementation Notes

- `records.ts` imports `migrateRecord` from `migrate.ts`, which imports only `type StoreName` back: a type-only edge, erased at build, so no runtime cycle.
- `db.ts` re-exports with `export { … } from`, so the Verification grep (`^export (function|const|type|interface)`) does not see them; the export lists were compared with the TypeScript checker (`getExportsOfModule`) instead: 36 names, identical.
- `memoryDb.test.ts` › "a transaction reads its own writes; others see them only after commit" asserted that a `db.get` made while a `readwrite` was pending reads `undefined`. That contradicts the matrix row "Read after write", so the assertion was dropped (the test is now "…they are stored on commit") and the row has its own test.
- An unblocked transaction still calls `touch()` at creation, so its timing is unchanged; only a queued one defers it until `ready` settles.

## Spec Change Log

## Review Triage Log

Pass 1: Blind Hunter, Edge Case Hunter, Verification Gap (no gaps).

- BH: `deferred-work.md` item-17 entry calls item 20 "a pure refactor" though memoryDb ordering changes: low, real. Patched (wording).
- BH: isolation assertion removed from "reads its own writes" without replacement: false. With the queue `db.get` waits for the commit (IndexedDB order); dirty reads are still caught by the "earlier transaction aborts" test (reads 5, not 99); Verification Gap confirmed.
- BH: missing queue tests (abort while queued, two readonly not blocking, rw→ro→rw chain, queued put): low, rejected. Code reading settles each (`blockers` filter, `leave()` on abort, ops apply only in `commit`); no user path reaches them outside fallback concurrency.
- BH: comments in `memoryDb.ts`, `memoryDb.test.ts`, `migrate.ts` still name db.ts as the only user: low, real. Patched.
- BH: `connection.ts` "Known limits (F6)" does not say the ordering gap is fixed: low, real. Patched.
- BH: no lint rule stops importers bypassing `db.ts`: low, rejected. Convention matches the rest of the repo; a new ESLint rule is added complexity for an unlikely mistake.
- BH: no test proves the export surface is unchanged: low, rejected. Checked with the TypeScript checker (36 names before and after) and `tsc` over every importer.
- BH: `db.ts` header counts `memoryDb.ts`/`migrate.ts` as touching browser storage: low, real. Patched (wording).
- BH: spec missing from the review diff: false. Deliberate; the spec goes only to the edge-case layer.
- BH: deferred entry has `source_spec: none`: false. That is the workflow's format for a goal split before any spec exists.
- ECH: a queued transaction aborted before its blockers settle resolves pending reads with data instead of rejecting: low, rejected. Same as before the change (reads already ran on a microtask after abort); callers abort through `abortQuietly` and drop the results; fix adds a guard for a fallback-only race.
- ECH: `records.ts` is not dependency-free (imports `migrate.ts`, which imports a type back): low, rejected. Type-only edge, no runtime cycle; `records.ts`'s header states it.
