---
title: 'Story 3.3: Recognize a known Note and reuse the cache'
type: 'feature'
created: '2026-11-30'
baseline_commit: 'f8653da9a71fc6bc58666a8dc6bf748621ed79f5'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Supplying a Note the browser already holds always generates again, which costs an AI call. An archived Note stays hidden, and an old Resultat can show questions from a set that replaced its own under the same key.

**Approach:** After extraction, Start and Demovelger look up the stored Note. A hit opens Notatoversikt with no request. A miss runs Genererer as today, and `saveGeneratedNote` already replaces the set and prunes progress. Re-supply un-archives the Note. A Round stores a copy of its Quiz Questions for Resultat. Refs: FR-4 · AD-9, AD-21 · NFR-5.

## Boundaries & Constraints

**Always:**
- Live hit: a valid Note `{noteHash}` with `currentCacheKey === cacheKey(noteHash, status.promptVersion, status.model)` and a valid set under that key. A `null` status is never a hit.
- Demo hit: a valid Note `demo:{noteHash}` with a valid current set, whatever its key. The stored key came from the Fixture, and the browser cannot know the Fixture's metadata without a request.
- The lookup runs before the send gate. A hit needs no Consent and no key, because nothing is sent.
- A hit sets `archived: false` in one `readwrite` transaction and changes nothing else. `saveGeneratedNote` also writes `archived: false`.
- 'Prøv igjen' never looks anything up. It always POSTs.
- A failed or below-minimum generation stores nothing (unchanged).
- F1 (option a): `composeRound` copies the Round's Quiz Questions into an optional Round field `quizQuestions`, with no `schemaVersion` bump. Resultat uses that copy when present.
- No new Microcopy. A storage failure in the lookup counts as a miss.

**Never:** automatic regeneration on open; a hit when the live key has changed; a new DB version; paste (3.4); `storage.*` messages (3.7); `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | State | Expected |
|----------|-------|----------|
| Live hit, other file name | Note + set at status key | Notatoversikt with Mastery, 0 POSTs |
| Key changed | stored `promptVersion` "1", status "2" | POST; progress kept for surviving IDs, rest pruned, new `currentCacheKey` |
| Archived | `archived: true` (hit or miss) | stored with `archived: false`, listed again |
| Set unreadable / status null | — | no hit (null status → gate as today) |
| Demo re-pick | `demo:` Note stored | opens, 0 POSTs |
| Generation fails | key changed, POST 500 | `err.generation`, old records unchanged |
| Old Resultat after same-key replace | Round has `quizQuestions` | its own questions and score |

</frozen-after-approval>

## Code Map

- `web/core/ids.ts` -- new pure `lookupKey(noteHash, mode, status) → {noteKey, cacheKey: string | null} | null` (`null` = live without status). Next to `cacheKey` / `demoKey`.
- `web/storage/db.ts` -- new `reopenStoredNote(noteKey, cacheKey | null): StorageResult<boolean>`, one tx over `notes` + `studySets` (reuse `withDb`, `abortQuietly`, the schemas). `saveGeneratedNote` (~:186): stop keeping `archived`. `RoundRecordSchema`: optional `quizQuestions`.
- `web/app/page.tsx` `onFile` (~:79) -- live: always `await waitForStatus()`, then look up. Hit → `router.push(notePath(noteKey))` with `busyRef` kept. Miss → the existing gate, using the same status.
- `web/app/demo/page.tsx` `pick` (~:56) -- the same lookup before `setGenerating`.
- `web/core/round.ts` (`Round`, `composeRound` ~:128) -- the optional `quizQuestions?: VerifiedQuizQuestion[]`, in Round order.
- `web/core/roundItems.ts` -- `roundQuizQuestions` prefers the copy (concept ID from the `{k}.qq{n}` prefix). `resultReady` with a copy skips `itemsResolve`. `Result.tsx` stays unchanged.
- Leave unchanged: `Generating.tsx` (each run POSTs, so the retry bypass is free), `requestStudySet`, `listNotes`.

## Tasks & Acceptance

**Execution:**
- [x] `ids.ts` + test -- `lookupKey`: live, live with null status, demo.
- [x] `db.ts` + `db.test.ts` -- `reopenStoredNote`: hit, wrong key, invalid set, archived restored, demo with any key, invalid Note. `saveGeneratedNote` writes `archived: false` (fix the tests at ~:572, ~:602, ~:742). The Round schema accepts `quizQuestions`.
- [x] `round.ts`, `roundItems.ts` + tests -- the copy is composed and preferred. Old Rounds behave as before.
- [x] `app/page.tsx`, `app/demo/page.tsx` + `page.test.tsx` -- a hit pushes the route with no Genererer. Null status → gate. Consent declined + hit → opens.
- [x] `e2e/generate.spec.ts` (`describe` "Story 3.3") -- a hit under a new file name gives 0 `/api/study-set` requests with chips kept. A changed key gives a POST, with progress kept or pruned. Archived → listed again. 'Prøv igjen' after a 500 → second POST.
- [x] `e2e/round.spec.ts` -- complete a Round, re-seed the set under the same key with a changed question, and Resultat shows the old question.
- [x] `.docs/deviations.md` D-30 (demo hit ignores the key, lookup before the gate, null status is no hit, `quizQuestions`); README feature bullet.

**Acceptance Criteria:**
- Given a stored Note at the current key, when I upload it under any file name, then Notatoversikt opens with its Mastery States and no request reaches the Proxy.
- Given an archived Note, when I re-supply it, then 'Dine notater' lists it again with its progress.
- Given a same-key replace after a completed Round, when I open its Resultat, then it shows the questions and score it had.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open `action_items` for "3.3", "Epic 3", FR-4, AD-9, AD-21, "cache", "Prøv igjen".
- `epic-2-retro-item-13` (F1, option a): Boundaries + AC 3. Close it in `sprint-status.yaml`.
- `deferred-work.md › spec-1-10` and `issues.md` story-1-10 ('Prøv igjen' bypasses the cache): Boundaries + the e2e retry check. Remove the entry and tick the issue.
- `epic-2-retro-item-16`: not triggered (no new route page or e2e file). It stays on Story 4.3.

## Implementation Notes

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-30): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG: no gaps, 3 other findings). Before patches the full suite was green: Vitest 726, pytest 173, Playwright 181.

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| EC1/BH1/BH2/VG1 | Live mode with Consent not accepted now awaits `waitForStatus()`. With the Proxy down, `consent.declined` waits for the ~17 s status budget, and the README says Consent does not wait. | medium | `page.tsx` now uses `mode === "live" ? await waitForStatus()`, where it used `gateNeedsStatus()` before. Real regression. Fix: wait only when Consent is accepted; otherwise use the already-answered `status`. | patch |
| VG2 | The `deferred-work.md` entry from spec-fix-gate-waits-for-status ("missing Consent does not wait") no longer matches | false after patch | EC1's patch restores no-wait for a missing Consent, so the entry stays correct. | reject |
| BH12 | The "Consent declined + hit" test mocks `checkSendGate`, which the hit path never calls | low | Real. The test has to change with EC1 anyway: drive it with the real setting. | patch (with EC1) |
| EC2 | Demo Mode toggled in another tab while the status wait is pending: lookup and gate use different modes | low | Needs a cross-tab toggle inside a ms-long wait. The fix is a guard branch. | reject |
| EC3/EC4 | `router.push` fails on a hit, so the drop zone or sample list stays busy | false | In-app `router.push` to a known route does not fail, and nothing demonstrates a failure. Story 3.1 rows push the same route. | reject |
| EC5/BH5 | A copied question without `.qq`, or a copy inconsistent with `itemIds`/`optionOrder` | false | `composeRound` copies only from the verified set, whose IDs come from `quizQuestionId` (`{k}.qq{n}`). Only a hand-made record could differ. | reject |
| EC6 | A `correctIndex` out of range in the copy | false | The copy is taken from a verified set (`verifyStudySet` plus the API's 0–3 check), and the schema matches the set's. | reject |
| EC7 | A key-changed replace deletes the Round's set, so Resultat is `note.missing` | false (scope) | F1 / option a covers a same-key replace only (frozen Boundaries). Behaviour is unchanged from before 3.3. | reject |
| EC8 | A hit on a set from another Note, or with zero concepts | false | The cache key starts with the Note Hash. A zero-concept set opens with `err.noConcepts` + 'Prøv igjen', the same as opening from 'Dine notater'. | reject |
| BH3 | A null status never hits, with no fallback to the stored key | false | A frozen decision: the key cannot be checked without the status (AD-9). | reject |
| BH4 | Resultat takes `lang` from the current set, not the copy | low | Rare: a same-key replace of the same Note's text keeps its language. The fix adds a stored field. | reject |
| BH6 | `reopenStoredNote` opens a readwrite tx on a miss too | low | Negligible cost for one lookup per drop. No user-visible effect. | reject |
| BH7 | A demo hit never refreshes a stale Fixture set | low | A frozen decision (demo hit with any key), recorded in D-30. | reject |
| BH8 | No component test for Demovelger hit/miss/storage failure | low | The e2e covers the hit, and the miss path is the unchanged Genererer path. | reject |
| BH9 | IndexedDB write helpers duplicated in e2e | low | Already tracked: `epic-2-retro-item-16` (e2e helper module, Story 4.3). | reject |
| BH10 | Tracking inconsistent (story `in-progress`, item-13 `done`, no new deferred entry) | false | The story moves to `review` at step 5. Item-13's "add a deferred-work entry" was the carry mechanism, now fulfilled by this story. | reject |
| BH11 | Diff missing the spec, context and issues files | false | Left out on purpose: the review diff holds code and docs, not the claims file. | reject |
| BH13 | The demo e2e does not check Mastery chips | low | The live hit e2e checks the chips on the same open path. | reject |
| VG3 | The retry e2e would pass even with a lookup on retry | low | Same-key retry is pinned by `e2e/notat.spec.ts:279-309` (1 POST). | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green.

**Manual checks:**
- 'Dine notater' at 1280 px: drop a stored Note's file renamed. Notatoversikt opens with no Genererer flash, and focus is on its `h1`.
- Same at 320 px: no horizontal scroll, and the drop zone stays busy until the route changes.
- Demovelger: pick an already stored sample. It opens the stored Note.
