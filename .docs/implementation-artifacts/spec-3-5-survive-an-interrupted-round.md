---
title: 'Story 3.5: Survive an interrupted Round'
type: 'feature'
created: '2026-11-30'
baseline_commit: 'e7540d472c7d242cb74364085f3de09e1a2945b1'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A student who reloads or closes the tab mid-Round can only get back through the Round URL, which they no longer have (D-26). Notatoversikt offers only 'Start runde', which silently abandons the unfinished Round.

**Approach:** Notatoversikt finds the Note's interrupted Round and shows `banner.interrupted` in the start block's slot, with 'Fortsett' (resume through the Round URL) and 'Ny runde' (the existing start path, which abandons the old Round). Also carry F2: a Round never starts from a Study Set that another tab has replaced. Refs: FR-15 · AD-11, AD-21 · NFR-8 · UX-DR20.

## Boundaries & Constraints

**Always:**
- Interrupted Round = the Note's `active` Round with ≥ 1 answer whose Items all resolve in the shown Study Set (`itemsResolve`, same `cacheKey`). If there are several, the newest `startedAt` wins. An `active` Round with 0 answers shows no banner; 'Start runde' abandons it, as today.
- Banner (DESIGN.md › Banner, mockup key-overview): `role="region"` with label `banner.label` ("Uferdig runde", new key, D-29). Text `banner.interrupted` "Du har en uferdig runde ({n} av {m} besvart)." with n = answers and m = Items. 'Fortsett' is primary, 'Ny runde' (`result.next` text) secondary. It sits under the Readiness Score in the start block's slot. 'Start runde' and its hint are not rendered while it shows. It adds no new Tab stops beyond its two buttons.
- 'Fortsett' → `router.push(roundPath(noteHash, roundId))`. The Round screen already resumes at the first unanswered Item (D-26).
- 'Ny runde' → `useStartRound.start()` (pending, `err.generation` inline on failure, as 'Start runde'). `startRound` already sets the old Round to `abandoned`. Its answers stay in `conceptProgress`.
- F2a: `useStartRound` composes from the Note's current Study Set. It reads the Note and, if `currentCacheKey` differs from the passed set, reads that set instead. `startRound` re-checks in its transaction that the Note's `currentCacheKey` equals `round.cacheKey`; otherwise nothing is written and the start fails.
- F2b (Tor, 2026-11-30, option A): on the Round screen, when a mark or answer fails, re-read the Round. If it is no longer `active` (abandoned or completed elsewhere), `router.replace(notePath(noteHash))` with no new text; Notatoversikt then shows the true state. A failure with the Round still `active` keeps today's `err.generation` and retry.

**Never:** a new IndexedDB version or field; recomposing a resumed Round; showing the banner for a `complete` or `abandoned` Round; `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | Stored state | Expected |
|----------|--------------|----------|
| Mid-Flashcards | active, 2 of 8 answered | banner "2 av 8 besvart"; no 'Start runde' |
| Mid-Quiz | active, 6 of 8 answered | banner "6 av 8"; 'Fortsett' opens the 7th Item (first unanswered question) |
| Not started | active, 0 answers | no banner; 'Start runde' shown |
| Ny runde | banner shown | old Round `abandoned`, its progress rows kept, new Round number n + 1 opens |
| Stale Round | active Round's Items not in current set | no banner |
| Stale set in tab | other tab regenerated (new `currentCacheKey`) | 'Start runde' composes from the new set; Round opens |
| Key changed mid-start | `currentCacheKey` ≠ `round.cacheKey` in tx | nothing written; `err.generation` |
| Abandoned elsewhere | Round screen open; Round set `abandoned` in another tab; I mark a card | answer not stored; page replaces to Notatoversikt |
| Write fails, Round active | mark fails, re-read shows `active` | stays; `err.generation` + retry as today |

</frozen-after-approval>

## Code Map

- `web/storage/db.ts`
  - New `readInterruptedRound(noteHash): StorageResult<RoundRecord | null>`, using `getAllFromIndex("rounds","noteHash")`, `RoundRecordSchema.safeParse`, `active` and ≥ 1 answer, newest `startedAt`.
  - `startRound` (~:318) adds `"notes"` to its tx and checks `currentCacheKey` (a missing or invalid Note → fail).
- `web/components/Round/useStartRound.ts:55` `begin()` -- read the Note (`readNote`) and, on a mismatch, `readStudySet(note.currentCacheKey)`.
- `web/app/notat/[noteHash]/page.tsx` `loadRecords` -- also load the interrupted Round (a failed read → null) and keep it only if `itemsResolve` with the shown set. Pass it to `NoteOverview`.
- `web/components/NoteOverview/NoteOverview.tsx:100` (start block, `StudyPanel`) -- the banner replaces the start block when a Round is present.
- `web/components/InterruptedBanner/*` (new) -- tokens per DESIGN.md `components.banner` (`surface`, `line`, `{spacing.quote-rule}` `accent` left rule, `rounded.sm`). Buttons from `Button`.
- `web/components/Round/Round.tsx` (~:121, 145 failure paths) -- F2b: on a failed mark or answer, `readRound`; not `active` → `router.replace(notePath(...))`.
- `web/i18n/messages.ts` -- `banner.interrupted`, `banner.label`, `banner.continue` ("Fortsett"); reuse `result.next`.
- `web/core/roundItems.ts:54` `itemsResolve`, `web/core/routes.ts` `roundPath` -- reuse.
- `e2e/round.spec.ts` (`startRound`, `playToResult`, card and quiz helpers), `e2e/seed.ts` `readStore` -- new `describe("Story 3.5")`.

## Tasks & Acceptance

**Execution:**
- [x] `web/storage/db.ts` + `db.test.ts` -- `readInterruptedRound` (none, 0 answers, complete/abandoned ignored, newest wins, invalid skipped); `startRound` key check (match, mismatch writes nothing, missing Note).
- [x] `useStartRound.ts` + test -- composes from the current set after a key change.
- [x] `web/i18n/messages.ts`, `InterruptedBanner/*` + test -- text with counts, region label, button order.
- [x] `page.tsx`, `NoteOverview.tsx` + `NoteOverview.test.tsx` -- banner replaces the start block under the score; stale Round shows no banner.
- [x] `Round.tsx` + `RoundScreen.test.tsx` -- F2b: abandoned → replace to Notatoversikt; active failure keeps `err.generation`.
- [x] `e2e/round.spec.ts` -- reload mid-Flashcards and mid-Quiz: answers kept, banner counts, no 'Start runde'. 'Fortsett' resumes at the right Item. 'Ny runde' abandons the old Round (`readStore`) and opens Runde n + 1. Axe at 1280/320 with the banner. F2b scenario.
- [x] `.docs/deviations.md` D-29 (`banner.label`, `banner.continue` keys, banner in the start slot under the score not above the `h1` as in the mockup, interrupted = ≥ 1 answer, F2 behaviour); EXPERIENCE.md › Microcopy; README bullet.

**Acceptance Criteria:**
- Given an interrupted Round, when I open the Note from 'Dine notater' or reload Notatoversikt, then the banner shows the right counts in the start block's slot, and 'Start runde' is not in the page.
- Given keyboard only, when I Tab from the `h1`, then 'Fortsett' and then 'Ny runde' are reached first, each with a visible focus ring.
- Given 'Ny runde' from the banner, when the new Round opens, then the old Round is `abandoned` and the Mastery from its answers is unchanged.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open sprint-status `action_items` for "3.5", "Story 3.5", "Epic 3", FR-15, UX-DR20, "interrupted", "banner", "abandoned".
- `deferred-work.md › spec-fix-start-round-under-readiness` (the banner in the start block's place under the Readiness Score; hide 'Start runde'): carried in Always and AC 1.
- `sprint-status.yaml › epic-2-retro-item-14` (F2: `startRound` checks the current `cacheKey`; a Round abandoned elsewhere says so): carried as F2a and F2b (Always). Close it when this story is done.
- `issues.md` 2026-11-25 story-2-1 "les gjennom D-18": not carried. It is a read-through, not work; D-29 references D-18's abandon rule.
- `epic-2-retro-item-16`: not triggered. 3.5 adds no route page or e2e spec. It stays deferred to 4.3.

## Implementation Notes

- The resume rule lives in one pure selector, `core/roundItems.ts` › `resumable(round, studySet)`: `active`, ≥ 1 answer, `round.cacheKey === studySet.cacheKey` and `itemsResolve`. `page.tsx` filters with it after `readInterruptedRound`; `NoteOverview` applies it again, so it never shows a banner for a stale or ended Round whatever it is passed.
- `startRound` now needs the Note: `db.test.ts` › `compose` stores one on the Round's key when none is stored (`ensureNote`), and the "missing Note" `lastPractisedAt` test deletes it after the start.
- `useStartRound` reads the Note first, so `Result.test.tsx` mocks `readNote` / `readStudySet` too; `QuizQuestion.test.tsx` and `RoundScreen.test.tsx` mock `readRound` (F2b).
- F2b: `Round.tsx` › `leftElsewhere()` re-reads the Round after a failed mark or answer; an unreadable Round counts as still `active` (keeps `err.generation` + retry). While it replaces to Notatoversikt, the controls stay pending.
- The banner's 'Ny runde' carries `aria-describedby` to its inline `err.generation` (`banner-error`), as 'Start runde' does.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-30): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG). Full suite before patches: Vitest 702, pytest 173, Playwright 175 green.

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| EC2/BH1 | 'Fortsett' stays live while 'Ny runde' is pending: push to the old Round, then to the new one, while the old one is being abandoned | low | Real: only 'Ny runde' gets `pending` in `InterruptedBanner`. Direct fix: pass `pending` to 'Fortsett' too. | patch |
| VG1 | The banner's 'Ny runde' failure and pending wiring in `NoteOverview` is untested | low | Pre-verified gap: `InterruptedBanner.test` sets the props itself, and `NoteOverview.test` never presses the button. | patch |
| BH4 | D-26 still says Story 3.5 owns the banner, with no pointer to D-29 | low | Real traceability gap. Direct doc correction. | patch |
| EC1 | Same active Round answered in another tab: the local Round is stale, and retry fails forever | low | Needs two tabs answering the same Round. This was already so before 3.5 (Epic 2). The fix adds a resync branch. | reject |
| EC3 | Banner loaded, then the Round ends in another tab: 'Fortsett' gives `note.missing` | low | Cross-tab only. `note.missing` offers the way back, where the banner is gone. The fix adds a read and a branch. | reject |
| EC4/EC5 | `router.replace` / `router.push` throwing leaves the controls locked or gives an uncaught error | false | The Next app router's `push`/`replace` do not throw synchronously in this app. No caller in the codebase has shown a throw, and the other push sites in Round.tsx do the same. | reject |
| BH2 | D-29 lists four docs to update but only one was updated, yet its status is `done` | false | `deviations.md` defines `done` as "in the app; planning doc still to update". Story 5.3 reconciles the docs. | reject |
| BH3 | Spec, sprint-status and `epic-2-retro-item-14` statuses disagree | false | Sprint-status moves to `review` at step 5. item-14 closes when the story is `done` (Carried items). | reject |
| BH5 | AC 1 is not tested via a row click in 'Dine notater' | low | The row link mounts the same page and `loadRecords` runs on mount. The 3.1 e2e covers the row → Notatoversikt path. | reject |
| BH6 | The page's `resumable` filter and a failed read have no page-level test | low | `NoteOverview` re-checks `resumable` (unit-tested with stale and other-key Rounds). A failed read is the same `.catch(() => null)` pattern as progress. | reject |
| BH7 | No test of the counts after answering more and going back | low | `loadRecords` re-reads on every mount. The counts are `answers.length`, already covered. | reject |
| BH8 | No tie-break for equal `startedAt` | false | `startRound` abandons every other `active` Round of the Note, so two active Rounds only arise from a race on the same millisecond. | reject |
| BH9 | e2e titles hard-code "2 av 9" / "6 av 9"; the matrix says 8 | low | Titles only; the assertions use the seed constants. | reject |
| BH10 | F2b for a Round completed elsewhere goes to Notatoversikt, not Resultat, and is untested in e2e | low | This is the decided behaviour ("abandoned or completed elsewhere", Always), and it is unit-tested. | reject |
| BH11 | The `db.test` `started({withNote:false})` helper now saves and then deletes the Note | low | Needed because `startRound` now requires the Note. The test still checks a missing Note at answer time. | reject |
| BH12 | `useStartRound`: `readNote` throwing is untested, and the stale-set read failure shows a generic error | false | `readNote` goes through `withDb` and never throws (it resolves `FAILED`). `begin` also has a try/catch. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck).

**Manual checks:**
- Notatoversikt at 1280 px after answering 2 cards and reloading: the banner under the score reads "Du har en uferdig runde (2 av n besvart)." and 'Start runde' is gone. Tab from the `h1` → 'Fortsett' → 'Ny runde' with visible focus.
- Same at 320 px, 'Studier' tab: the banner wraps with no horizontal scroll, and the buttons are ≥ 44 px.
- 'Fortsett' opens the third card. Go back, then 'Ny runde' opens "Runde 2", and the banner is gone afterwards.
- F2b: open the Round in two tabs, press 'Ny runde' via Notatoversikt in tab B, then answer in tab A. Tab A lands on Notatoversikt (no error).
