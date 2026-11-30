---
title: 'Story 3.7: Robust storage'
type: 'feature'
created: '2026-11-30'
baseline_commit: 'b99d82ec2c5cd5f356a89ba0da32ca90d790b343'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Storage failures read as `err.generation` or `note.missing`. Invalid records are skipped silently and never removed. Without IndexedDB, or with a full disk, nothing saves and the study loop stops. The student is never warned that the browser may delete their data.

**Approach:** `web/storage/` gets migrate-before-validate, a per-Note reset (`storage.reset`) and an in-memory fallback (`storage.unavailable`). Start shows `storage.warning` once, and Innstillinger › Lagring keeps the same text. Refs: FR-21 · AD-10, AD-21 · NFR-8 · DR-1 · UX-DR32.

## Boundaries & Constraints

**Always:**
- **Migration:** every read runs `migrateRecord(store, raw)` (chained `vN → vN+1` steps) before Zod. The registry is empty because v1 is the only shipped version. The runner is tested with an injected v0 → v1 step.
- **Reset:** a Note is reset when its Note record, or any `studySets` / `conceptProgress` / `rounds` row with its `noteHash`, is present but invalid after migration. Unknown `schemaVersion` counts as invalid. Reset deletes all of that Note's records in one transaction. `listNotes` sweeps every Note. Notatoversikt resets its own Note and shows `storage.reset` in place of `note.missing`.
- **Fallback:** if `openDb` rejects, or a transaction fails with `QuotaExceededError`, the rest of the page's life runs on an in-memory DB. On a quota switch, all stored records are copied to memory first (empty if the copy fails; Tor, option A). The failed call is retried once. The `db.ts` signatures and atomicity stay the same.
- **Placement (Tor, option A):** `storage.unavailable` sits in a strip under the top bar on every screen (`role="status"`, banner tokens). `storage.warning` and `storage.reset` are plain text under the 'Dine notater' `h1` or `start.empty`: no live region and no Tab stop.
- **Warning:** shows when Consent is decided and the optional setting `storageWarningShown` is not true. The flag is set when it shows, and the text stays until Start unmounts.
- **Cross-tab:** last write wins (no locking). The README documents this and the deletion risk.
- **Microcopy:** `storage.*` ships verbatim. New key `settings.storage.h2` ("Lagring"), D-32.

**Never:** a new IndexedDB or `schemaVersion` version; resetting more than the bad Note; replacing `window.indexedDB`; storage access outside `web/storage/`; `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | State | Expected |
|----------|-------|----------|
| Unknown version | Note `schemaVersion: 99` | its records deleted, other Notes listed, `storage.reset` |
| Bad child row | one `rounds` row fails Zod | whole Note reset |
| Corrupt Note by URL | invalid Note at `/notat/{hash}` | reset; `storage.reset` view with 'Tilbake til start' |
| No IndexedDB | `indexedDB.open` errors | memory; strip shown; Demo Round → Resultat works |
| Quota | put fails with `QuotaExceededError` | copied to memory; action succeeds; strip shown |
| Other write error | non-quota failure | `err.generation`, as today |
| Warning | first Start after Consent | shown once; not on the next visit |

</frozen-after-approval>

## Code Map

- `web/storage/db.ts` -- `withDb` (:137) chooses IndexedDB or memory. Each `catch` returns `failure(e, tx)`, which flags quota so `withDb` switches and retries. `parseRecord(store, row)` (migrate + parse) replaces every `safeParse`. `listNotes` returns `{ entries, reset }`. New: `resetNote`, `isStorageUnavailable`, `subscribeStorage`, `__resetStorageForTests`.
- `web/storage/migrate.ts` (new) -- `MIGRATIONS` (empty), `migrateRecord(store, raw, registry)`.
- `web/storage/memoryDb.ts` (new) -- the `IDBPDatabase` subset that `db.ts` uses (transaction/objectStore/index get, put, delete, getAll, getAllKeys; `done`, `abort`, `error`; `db.get`, `getAllFromIndex`, `close`). Writes are staged, then committed on a macrotask after the last request. Values go through `structuredClone`. Not `fake-indexeddb`, because `idb` checks `instanceof` against the native globals.
- `web/storage/settings.ts` + `AppSettings.tsx` -- `storageWarningShown`, `markStorageWarningShown()` (like `setDemoMode`).
- `web/components/StorageNotice/*` (new) -- `useSyncExternalStore` on `subscribeStorage`. It probes `openDb` on mount and sits in `AppShell` › `ShellBody` under `TopBar`.
- `web/app/page.tsx` -- new `listNotes` shape, warning and reset notices.
- `web/app/notat/[noteHash]/page.tsx` `loadRecords`, `notat/shared.tsx` `NoteMissing({ reset })` -- an invalid (not missing) Note or set goes through `resetNote`.
- `web/app/innstillinger/page.tsx` + `components/StorageSettings/*` (new) -- 'Lagring' after `DemoSettings`.
- `web/i18n/messages.ts` -- the `storage.*` keys (EXPERIENCE.md :203-205) and `settings.storage.h2`.
- Existing tests to update: `db.test.ts` cases with `indexedDB = undefined` now expect memory. The `app/page.test.tsx` mock of `listNotes` (:29) changes too.
- `e2e/seed.ts` (`seedConsent`, `seedNoteRecords`, `readStore`) and the put-patch pattern from `e2e/round.spec.ts:172` -- copy the pattern; do not import from a spec.

## Tasks & Acceptance

**Execution:**
- [x] `storage/migrate.ts` + test -- current version passes, v0 → v1 is applied, unknown or missing version stays unchanged.
- [x] `storage/memoryDb.ts` + test -- reads and writes, index reads, abort discards, sync DataCloneError.
- [x] `storage/db.ts` + `db.test.ts` -- reset sweep (unknown version, bad child row, other Note untouched, count); `resetNote`; no IndexedDB → memory; quota on save and on a mark → switch, copy, retry; non-quota failure unchanged; two saves → last wins.
- [x] `settings.ts`, `AppSettings.tsx`, `messages.ts`, `StorageNotice`, `StorageSettings`, `AppShell.tsx`, `innstillinger/page.tsx` + tests.
- [x] `app/page.tsx`, `notat/[noteHash]/page.tsx`, `notat/shared.tsx` + tests -- warning once; reset notice; invalid vs missing.
- [x] `e2e/storage.spec.ts` (new) -- no IndexedDB: full Demo Round; quota during a mark; v99 Note reset with the other kept; warning once, then in Innstillinger; axe at 1280 and 320 px.
- [x] `.docs/deviations.md` D-32, EXPERIENCE.md Microcopy, README storage paragraph.

**Acceptance Criteria:**
- Given storage is unavailable, when I finish a Demo Round, then Resultat shows the score, and the strip stays on every screen until reload.
- Given keyboard at 320 px, when the notices show, then they add no Tab stops and cause no horizontal scroll.

## Carried items

Searched `deferred-work.md`, open `issues.md` items, open `action_items` and the epic retros for 3.7, Epic 3, FR-21, AD-10, NFR-8, storage, Lagring, quota and migrat.
- `epic-1-retro › R4` (every read failure shows `note.missing`): carried for Notatoversikt (Reset). The Round and Resultat routes keep `note.missing`; the next visit to Start resets the Note.
- `epic-1-retro › R8 (c)` (no cross-tab `storage` listener): not carried. Last write wins is decided (AD-10) and goes in the README.
- `epic-2-retro-item-16`: not triggered, since there is no new route page. It stays with 4.3.

## Implementation Notes

- Notatoversikt calls `resetNoteIfInvalid(noteHash)` (one function instead of the planned `resetNote`): it reads the Note and every row with its `noteHash`, and resets only when one is present but invalid, so a missing Note still gets `note.missing`. It runs only after `readNote`/`readStudySet` fail.
- `listNotes` now reads all four stores in one `readonly` transaction (one `getAll` each) instead of a `get` per Note. An invalid row with no stored Note is deleted but not counted in `reset`.
- Quota is detected from the thrown error or `tx.error` (`failure(e, tx)`). `QUOTA` is a sentinel with the same shape as `FAILED`, so callers never see a new code.
- Warning rule: decided at Start's mount, or `accepted` while Start is open. A decline in the gate dialog goes to Demovelger, so the flag is not set there (D-32).
- The strip keeps an empty `role="status"` region in every page. Two e2e locators (`consent.spec.ts:213`, `demo.spec.ts:187`) are now scoped to `main`. Three exact settings assertions now include `storageWarningShown: true` where Start is shown after the decision. `notat.spec.ts` "Study Set invalid" now expects `storage.reset` (the deliberate 3.7 change).
- Suite: Vitest 802, pytest 173, Playwright 192 green (`docker compose --profile test build && docker compose run --rm test`).

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-30): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG). Full suite before patches: Vitest 802, pytest 173, Playwright 192 green. After patches: Vitest 806, pytest 173, Playwright 192 green.

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| VG1/BH4 | The quota branch via `tx.error` (how browsers report quota at commit) is untested | medium | Pre-verified: both quota tests throw `QuotaExceededError` synchronously from `put`. The new test throws `AbortError` and puts the quota error on the transaction; it fails when `isQuota(txError)` is removed (checked). | patch |
| VG2 | Quota fallback in `startRound` is untested | low | Pre-verified gap. Test added: `startRound` under a quota `put` succeeds in memory and the Round reads back. | patch |
| EC1 | An invalid current Study Set whose `noteHash` is missing or wrong is never reset | low | Real: `invalidNoteHashes` only saw sets through the `noteHash` index. It now also checks the set at `currentCacheKey` (list sweep and `resetNoteIfInvalid`); test added. | patch |
| EC2 | Regenerating over an invalid stored Note keeps its invalid old rows, so the next sweep resets the fresh Note | medium | Real: `saveGeneratedNote` wrote the fresh Note and deleted nothing (`db.ts`, invalid branch). It now deletes the Note's other sets, progress rows and Rounds in the same transaction; the older test asserted "nothing deleted" and now asserts the 3.7 rule. | patch |
| BH5 | The warning flag can be set while nothing of Start shows (list pending, or Genererer in its place) | low | Real: the effect ran on mount whatever `stored` was. It now waits for `stored !== null && generating === null`; test added. | patch |
| BH8/EC8 | `putRaw` opens `torsa` without `onupgradeneeded`, so it can create an empty database before the app does | medium | Real race in "unreadable Note opened by URL" (`checkStorage` is async after the h1 shows). Upgrade handler copied from `seedNoteRecords`. | patch |
| BH6/EC9 | "two tabs: the later write wins" runs two sequential saves on one connection | low | True; the title overclaimed. Renamed. Cross-tab is no locking by design (AD-10) and goes in the README. | patch |
| BH7 | The e2e quota title says "the rest of the Round runs in memory" | low | The test checks one mark. Title now says what it checks. | patch |
| BH15 | `StorageSettings` comment says "after it has been shown once" | low | The component always shows it. Comment corrected. | patch |
| BH1/EC4 | A tab on old code deletes Notes written with a newer `schemaVersion` | low | Real outcome, but the frozen intent says unknown version counts as invalid and is reset (epics.md AC 1, Always › Reset). It only matters after a version bump, which needs a migration story anyway. | reject |
| BH2/EC7 | Any `openDb` rejection (also transient) switches to memory for the session | low | `DB_VERSION` is 1 and never changes, so `blocked`/`VersionError` cannot occur today; FR-21 says fall back when IndexedDB is unavailable. A transient-error retry adds branches. | reject |
| BH3/EC6 | A write that commits on IndexedDB after the quota copy is missing from memory | low | Needs two overlapping writes during a quota switch. The fix needs a replay or a retry branch. | reject |
| EC3 | A tab rewrites a corrupt Note between the sweep's read and its delete | low | Needs a concurrent rewrite of the same corrupt Note in a millisecond window; the fix re-validates inside the delete. | reject |
| EC5/EC10 | Invalid rows without a string `noteHash` stay stored | low | They belong to no Note and are never read by any screen; there is nothing to reset. | reject |
| VG3 | No test for a failed delete during the `listNotes` sweep | low | A failure inside a failure path; needs a `delete` patch helper. | reject |
| VG-other | `__resetStorageForTests` keeps listeners | false | The only subscriber in tests unsubscribes; no leak is reachable. | reject |
| BH9 | Spec, sprint-status and D-32 statuses disagree | false | Sprint-status moves to `review` at step 5; `done` in D-32 means "in the app" (deviations.md). | reject |
| BH10 | `epic-3-context.md` changes the Paste bullet, not Robust storage | false | That edit refreshed the cached context with the 3.4 keys (EXPERIENCE.md was newer); the 3.7 decisions live in D-32 and this spec. | reject |
| BH11 | Tests mutate the exported `MIGRATIONS` | low | Restored in `finally`; the registry is empty in production. | reject |
| BH12 | One invalid leftover row resets the whole Note (Mastery lost) | false | The frozen intent decides this ("any row with its noteHash"; matrix "Bad child row → whole Note reset"). | reject |
| BH13 | `memoryDb` resolves a `get` sent before a `put` in the same tick with the put's value | low | `db.ts` never does that (it awaits between reads and writes). | reject |
| BH14 | `storage.warning` mentions export, which comes with Epic 4 | false | Approved Microcopy, shipped verbatim by the frozen intent. | reject |
| BH16 | The reset view's document title is the whole sentence | low | Cosmetic; heading and title stay one key, as for `note.missing`. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green.

**Manual checks:**
- 1280 px, first Start after Consent: `storage.warning` under the `h1`; gone after a reload; shown in Innstillinger › Lagring; Tab order unchanged.
- DevTools: set a Note's `schemaVersion` to 99 and reload Start: `storage.reset` shows, that row is gone, the others stay.
- Firefox private window or blocked storage: the strip shows on Start, Notatoversikt, Round and Innstillinger, and a Demo Round completes.
- 320 px: the strip wraps with no horizontal scroll, and the top bar's focus rings stay visible.
