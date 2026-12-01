---
title: 'Story 4.6: Panic Mode «Eksamen om en time»'
type: 'feature'
created: '2026-12-01'
baseline_commit: 'c52ac64c102d736fa623bf9a0923d246f2959981'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A student with an exam in one hour gets the normal FR-18 Round (weak spots first, least recently shown), not the concepts that matter most. FR-20 (Should) asks for an "Eksamen om en time" Round of the most central concepts.

**Approach:** A pure `core/composePanicRound` picks the 10 eligible concepts with the best Centrality Rank and orders them shaky → new → known, reusing `composeRound`'s item building. A secondary button beside 'Start runde' starts it through the existing Round transaction. The Round screen shows `panic.start`. Everything is behind `features.panicMode`, turned on in the last commit.

## Boundaries & Constraints

**Always:**
- Eligible = covered concepts, as in `composeRound`. A concept with no progress row is `new`. Selection = first 10 eligible by Centrality Rank (all if fewer). Then stable reorder shaky → new → known (rank order kept inside each group). Shaky concepts outside the top 10 are left out (FR-20, the one exception to FR-18).
- Items per concept as FR-18: all Flashcards plus one rotating Quiz Question (`nextQuizQuestionId`). Same `itemIds`, `optionOrder`, `quizQuestions`, `usedQuizQuestionIds` shape as `composeRound`.
- A Panic Round has `review: false` and `panic: true`. The start goes through `useStartRound` → `startRound(composition)` (Story 2.1 transaction, unchanged), with the same re-read of the Note and Study Set and the same pending and failure handling.
- The Round screen shows `panic.start` ("Eksamen om en time: de {n} viktigste begrepene.", n = concept count) where `round.review` shows, for the whole Round, including after a reload or 'Fortsett'.
- New button key `panic.button` = "Eksamen om en time" (label from EXPERIENCE.md screen 4, which has no key yet).
- `features.panicMode` false: no button, and `composePanicRound` is never called. Every test passes with the flag off and with it on.

**Never:**
- No change to `composeRound`'s output, `startRound`, the Mastery update or Resultat. Resultat 'Ny runde' after a Panic Round starts a normal Round.
- No panic button while the interrupted-Round banner shows, or when no concept is covered.
- No schema version bump or migration. `panic` is an optional field, absent on older Rounds.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| ≥ 10 eligible | 14 covered, mixed states | Top 10 by rank, ordered shaky → new → known; shaky at rank 12 left out | N/A |
| < 10 eligible | 6 covered | All 6, ordered by state | N/A |
| All known | 10 known | 10 by rank, `review: false`, `panic: true` | N/A |
| Uncovered | Rank 1 not covered | Skipped; next covered fills the slot | N/A |
| None eligible | 0 covered | `null` (no button rendered) | N/A |

</frozen-after-approval>

## Code Map

- `web/features.ts:8` -- `panicMode: false` already exists. Set it to `true` in the last commit only.
- `web/core/round.ts:133` -- `composeRound`. Lines 134–146 (eligible candidates) and 156–189 (item building, return) move into private helpers shared with the new `composePanicRound(input: ComposeRoundInput)`. `Round` type (35–60): add optional `panic?: boolean`. Reuse `sortConcepts` (`core/overview.ts:6`), `nextQuizQuestionId`, `shuffledIndices`, `ROUND_SIZE`.
- `web/core/round.test.ts:59` -- `composeRound` tests. Add a `composePanicRound` describe block. Existing tests must pass unchanged.
- `web/components/Round/useStartRound.ts:26,57–84` -- `begin()` hard-codes `composeRound` at line 69. Let `start` take an optional composer (default `composeRound`).
- `web/storage/db.ts:83,596` -- `RoundRecordSchema` is `z.looseObject`; `startRound` takes any `RoundComposition`. No change.
- `web/components/NoteOverview/NoteOverview.tsx:142–176` -- `StudyPanel`: the non-interrupted branch renders `div.start` with the primary 'Start runde' (153–160). Add the secondary `Button` there when `features.panicMode`. It shares `pending` with Start runde.
- `web/components/Round/Round.tsx:289` -- `round.review` line. Add a `panic.start` line in the same slot.
- `web/i18n/messages.ts:115` -- `overview.*` keys. Add `panic.button` and `panic.start` with a source comment (D-2, D-34). `format()` fills `{n}`.
- `.docs/deviations.md:10` -- D-2 records `panic.start` (status `planned`). Last row D-33.
- `e2e/round.spec.ts:295` -- Story 2.1 start tests. `e2e/seed.ts`: `seedNoteRecords`, `SeedConceptProgress`, `readStore`, `mainButton`, `axeBlocking`.

## Tasks & Acceptance

**Execution:**
- [x] `web/core/round.ts` -- extract shared helpers, add `composePanicRound`, add `panic?: boolean` to `Round` (set `true` only by the panic composer) -- one item builder, so FR-18 item rules cannot drift.
- [x] `web/core/round.test.ts` -- unit tests for every matrix row, plus: items per concept equal `composeRound`'s for the same concept, and `panic` is absent from `composeRound` output.
- [x] `web/components/Round/useStartRound.ts` -- optional composer argument to `start`; default unchanged.
- [x] `web/i18n/messages.ts` -- add `panic.button` and `panic.start`.
- [x] `web/components/NoteOverview/NoteOverview.tsx` (+ module CSS if needed) -- secondary 'Eksamen om en time' beside 'Start runde', gated by `features.panicMode`, `hasCoveredConcept` and no interrupted banner; wraps under it at 320 px.
- [x] `web/components/Round/Round.tsx` -- show `format("panic.start", {n})` when `round.panic`.
- [x] `web/components/**/*.test.tsx` -- Vitest for the button's three hidden cases (flag off, banner, no covered concept) and the start line.
- [x] `e2e/round.spec.ts` -- `describe("Story 4.6")`: seed 12 concepts (rank-11 shaky), press the button with the keyboard, assert the Round holds the top 10, shaky first, `panic.start` shows with n = 10, the rank-11 concept is absent, and axe passes. Wait on locators only, no `waitForTimeout`.
- [x] `.docs/deviations.md` -- D-2 status → `done` (key in `messages.ts`); add D-34: key `panic.button` plus the optional Round field `panic`. Docs to update: EXPERIENCE.md Microcopy, architecture Round record.
- [x] `web/features.ts` -- `panicMode: true`, as the last commit.

**Acceptance Criteria:**
- Given `features.panicMode` is true, Notatoversikt with covered concepts and no interrupted Round, when I press 'Eksamen om en time', then a Panic Round starts through the Story 2.1 transaction, and its screen shows "Eksamen om en time: de {n} viktigste begrepene."
- Given a Panic Round, when I mark, answer and finish it, then Flashcards, Quiz, Resultat and Mastery behave as in a normal Round, and Resultat 'Ny runde' starts a normal Round.
- Given a Panic Round is interrupted and resumed with 'Fortsett', when the Round screen renders, then `panic.start` still shows.
- Given `features.panicMode` is false, when Notatoversikt renders, then no Panic Mode entry is shown.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open sprint-status `action_items` for "4.6", "Story 4.6", "Epic 4", FR-20, "panic", "panikk", "Eksamen om en time".
- None found. `epic-3-retro-item-17` and `-20` name Story 4.5. `epic-2-retro-item-16` names Story 4.3.

## Implementation Notes

- Commits on `story/4-6-panic-mode-eksamen-om-en-time`: `54bdfe1` (feature, flag off), `c9da6ff` (e2e fix), `724adde` (`panicMode: true`, last).
- `web/core/round.ts`: `composeRound` split into private `eligibleCandidates` and `buildComposition`; `composePanicRound` reuses both. `panic: true` is spread in only when true, so normal Rounds carry no `panic` key.
- Outside the Code Map: `e2e/notat.spec.ts` desktop Tab-order test now expects 'Eksamen om en time' after 'Start runde' when the flag is on; `web/core/tokens.test.ts` flag test allows flags of completed stories (`panicMode`) to be on.
- `NoteOverview.module.css` `.start` is now a wrapping row; non-button children (hint, error) take a full row.
- `NoteOverview.test.tsx` mocks `features` as a mutable copy of the shipped flags, so other tests run with the shipped value.
- `RoundRecordSchema` is not extended: `panic` passes through the loose object unvalidated (as the spec allows).
- After review (Tor, 2026-12-01, BH1): new key `panic.startOne` ("Eksamen om en time: det viktigste begrepet.") for a one-concept Panic Round, same pattern as `readiness.gapOne`; recorded in D-34.
- Verified: Docker suite green with the flag on (Vitest 875, pytest 221, Playwright 202 passed / 1 skipped) and off (Playwright 199 / 4 skipped).

## Spec Change Log

## Review Triage Log

Pass 1 (2026-12-01): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG: no gaps found).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| EC1 / BH2 | `panic` not declared in `RoundRecordSchema`; a non-boolean value turns the line on by truthiness | low | `db.ts:83` loose object; only a corrupt record reaches it, fix is one schema line | patch |
| EC2 | `review` and `panic` both true stack two lines | false | `composePanicRound` always sets `review: false`; `composeRound` never sets `panic` | reject |
| EC3 | Flag off while a Panic Round is active still shows `panic.start` | low | Flag is build-time; the line describes that stored Round correctly; rare | reject |
| EC4 | e2e reads the flag from source, image may be stale | low | AGENTS.md pitfall already requires a rebuild; process, not code | reject |
| BH1 | "de 1 viktigste begrepene" is ungrammatical for n = 1 | low | Needs a Note with one covered concept; fix needs a new Microcopy key (Tor's call) | reject, raised with Tor |
| BH3 | No `db.test.ts` case for `panic` round-trip | low | e2e reads the store after start and after reload (`panic: true`, absent on round 2) | reject |
| BH4 | `useStartRound.test.tsx` not extended for `compose` | low | Re-read branch is unchanged shared code; NoteOverview test covers the composer argument | reject |
| BH5 | Both buttons pending together | low | Spec Always: shares `pending` with Start runde; one start at a time | reject |
| BH6 | Panic button has no hint; `overview.start.hint` may read as covering it | low | Hint is tied only to 'Start runde' via `aria-describedby`; no UX contract text for a panic hint | reject |
| BH7 | `panic.start` not announced on entry | low | Same pattern as pre-existing `round.review` | reject |
| BH8 | `panic.start` styled with `styles.review` | low | Couples two lines through one class name; direct fix | patch |
| BH9 | e2e hard-codes the panic Microcopy | low | `MSG` map exists in the spec files; direct fix | patch |
| BH10 | e2e "plays like a normal Round" cannot tell composers apart | false | `panic: true` is set only by `composePanicRound`; composer order is tested in the keyboard e2e and unit tests | reject |
| BH11 | Flag-off e2e test never runs now | false | Spec requires both flag states; suite was run with the flag off (199 passed / 4 skipped) | reject |
| BH12 | No tied-rank test at the top-10 cut | low | Tie order is `sortConcepts` (pre-existing, Story 1.11) | reject |
| BH13 | Spec and context file not in the diff | false | Committed with the story at step 5 | reject |
| BH14 | `tokens.test.ts` ON list kept by hand | low | Comment names the convention; each Should story edits it with its flag | reject |

## Design Notes

A Panic Round is stored as a normal Round plus `panic: true`, so the existing resume, Resultat and Mastery paths need no branch. The flag only drives the start line. It stays optional so older Rounds still parse under the loose schema (no AD-20 bump).

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck, contract diff).

**Manual checks:**
(Rebuild first: `docker compose up -d --build proxy web`.)
- Notatoversikt (Demo Note, no interrupted Round) at 1280 px: Tab reaches 'Start runde' then 'Eksamen om en time', both with a visible focus ring; Enter on the second starts a Round whose screen shows "Eksamen om en time: de 8 viktigste begrepene." (or the Note's count).
- Same screen at 320 px: the two buttons wrap with no horizontal scroll, each ≥ 44 px high.
- Leave the Panic Round halfway and return: the banner shows and 'Eksamen om en time' is hidden; 'Fortsett' resumes it with the start line still shown.
