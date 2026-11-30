---
title: 'Epic-3 retro item 19: four small fixes (stale banner, replace sourceType, paste bound, Simpler timeout default)'
type: 'bugfix'
created: '2026-11-30'
status: 'done'
baseline_commit: 'ecaeae6ab1f1f8bde8d790bdc9ecb7c0312db27b'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The epic-3 retro (`epic-3-retro-2026-11-30.md`, F3, F4, F5, V1; action `epic-3-retro-item-19`) found four small defects:
- 'Fortsett' on a banner whose Round was ended in another tab shows `note.missing` for a Note that exists.
- A Study Set replace keeps the stored `title` but takes the new `sourceType`, so a file Note re-supplied by paste, or the reverse, shows a mixed file name.
- Pasted text has no size bound before the synchronous main-thread pipeline, so a multi-MB paste freezes the tab.
- The Proxy's 15 s `SIMPLER_TIMEOUT_S` default is never asserted.

**Approach:** One fix PR with four targeted changes and a test for each. Tor decided on 2026-11-30 that the four ship together (retro action 3).

## Boundaries & Constraints

**Always:**
- Stale banner, option A (decided by Tor 2026-11-30): 'Fortsett' re-reads the Round. If it is still `active`, it opens the Round URL as before. Otherwise Notatoversikt reloads its records in place: no navigation and no new text. The banner goes away, and 'Start runde' (or a newer banner) shows. D-18 is unchanged: an abandoned or complete Round's URL still shows `note.missing`.
- A replace keeps `title` and `sourceType` together from the stored Note. This extends AD-21 "Replacing a Study Set": user fields and the title are kept.
- An over-long paste is rejected with the existing `err.tooLong` before any extraction runs, shown and focused under the text area like the other paste errors. The text stays in the field.
- The paste bound is a character count, `MAX_PASTE_CHARS = 300_000`: about three times the length of 15 000 words, so no valid Note is rejected by it.

**Never:**
- New Microcopy keys.
- A `maxLength` on the text area: it truncates silently, and the truncated text could then pass.
- A change to the generation timeout, or to the Simpler timeout values themselves.
- Touching the reset or `startRound` logic (that is action 1, `epic-3-retro-item-17`).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Stale banner | Notatoversikt shows the banner; the Round was abandoned or completed in another tab; press 'Fortsett' | Notatoversikt reloads in place; the banner is gone; the URL is unchanged | A failed re-read opens the Round URL as before |
| Replace file → paste | Stored `.md` Note "A"; same text pasted after a cache-key change; generation succeeds | Note keeps `title` "A", `sourceType` "md"; source panel "A.md" | N/A |
| Replace paste → file | Stored pasted Note; same text uploaded as `.txt` after a key change | Keeps `sourceType` "paste"; shows the bare title | N/A |
| Huge paste | 300 001 characters | `err.tooLong` under the text area at once, focused; nothing extracted | Text kept |
| Bound edge | Exactly 300 000 characters | Runs the normal pipeline (tooShort / tooLong by words, or OK) | N/A |

</frozen-after-approval>

## Code Map

- `web/components/NoteOverview/NoteOverview.tsx:63,82` -- `resume`, and `onContinue` pushes `roundPath`. Re-read with `readRound`, then push or call the reload callback.
- `web/app/notat/[noteHash]/page.tsx:42-52,68,88,119` -- `loadRecords` and the `reload` counter, already used after a regenerate. Pass a reload callback to `NoteOverview`.
- `web/app/notat/[noteHash]/runde/[roundId]/page.tsx:31-43` -- do not change (D-18 stays).
- `web/components/Round/Round.tsx:189-201` -- `leftElsewhere`, the existing replace-to-overview pattern (F2b).
- `web/storage/db.ts:310-317` -- the replace branch. Destructure `sourceType` with `title`.
- `web/storage/db.test.ts:582,620-633` -- `NEW_FILE` (pdf over a stored md). The "user fields" test currently expects `sourceType` from `NEW_FILE`; change it to the stored one.
- `web/extract/text.ts:84-97` -- `extractPastedText`. Add the character check first, and export `MAX_PASTE_CHARS`.
- `web/app/page.tsx:148-160` -- the paste handler. It already routes `result.error` to `reject(…, "paste")`, so no change is expected.
- `proxy/app/config.py:49,64` -- the Simpler timeout defaults. `proxy/tests/test_guards.py:216` shows the `load_settings()` assertion pattern.

## Tasks & Acceptance

**Execution:**
- [x] `web/storage/db.ts` -- keep `sourceType` with `title` on replace; update the doc comment.
- [x] `web/storage/db.test.ts` -- update the user-fields expectation. Add paste → file and file → paste replace cases.
- [x] `web/extract/text.ts` -- check `text.length > MAX_PASTE_CHARS` → `err.tooLong` right after the leading BOM is stripped, before splitting (review BH8/EC5).
- [x] `web/extract/text.test.ts` -- test the bound and its edge (300 000 runs the pipeline, 300 001 is rejected).
- [x] `web/app/page.test.tsx` -- an over-long paste shows `err.tooLong` under the text area, focused, with the text kept.
- [x] `web/components/NoteOverview/NoteOverview.tsx` + `web/app/notat/[noteHash]/page.tsx` -- 'Fortsett' re-reads the Round and pushes only when it is still `active`, otherwise calls `onReload`. Add a Vitest and an e2e two-tab case next to `round.spec.ts:1413`.
- [x] `proxy/tests/test_simpler.py` -- with `SIMPLER_TIMEOUT_S` unset, `load_settings().simpler_timeout_s == 15`, and `Settings().simpler_timeout_s == 15`.

**Acceptance Criteria:**
- Given an over-long paste, when it is submitted, then `extractPastedText` returns `err.tooLong` without calling `toParagraphs`.
- Given the full suite, when it runs, then it is green with no new `page.waitForTimeout`.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open `action_items` for "item-19", F3, F4, F5, V1, FR-2, FR-15, FR-16, "paste", "banner", "Fortsett", "sourceType", "SIMPLER_TIMEOUT".
- `sprint-status.yaml › epic-3-retro-item-19` (open; added by PR #46, not yet on `main`): this spec. Close it when done.
- `issues.md` 2026-11-29 story-3-1 BH7 (truncated title on touch): different screen, not carried.

## Implementation Notes

## Spec Change Log

## Review Triage Log

Pass 1 (blind-hunter BH, edge-case EC, verification-gap VG).

| # | Finding | Verdict | Evidence | Route |
|---|---------|---------|----------|-------|
| BH1/EC3/VG1 | A Round deleted (not ended) in another tab: `readRound` returns FAILED, 'Fortsett' pushes to `note.missing` | low | Real, but rounds are deleted with the Note still present only in `saveGeneratedNote`'s invalid-Note branch (`db.ts:298-309`); a valid Note's Rounds are abandoned. Telling not-found from failure needs a new `readRound` result. | reject |
| BH2 | A Round completed elsewhere now reloads instead of reaching Resultat | false | The frozen Always line names "abandoned or completed in another tab" → reload in place (D-29 option A). | reject |
| BH3/EC1 | Double click on 'Fortsett' during the re-read: two pushes or two reloads | low | Same URL twice or an idempotent re-read; the guard adds state for a millisecond window. | reject |
| EC2 | 'Ny runde' pressed during the 'Fortsett' re-read | low | A millisecond window between two presses; a guard adds a ref and a branch. | reject |
| BH4/EC4 | `onContinue` resolves after unmount and navigates | low | Same millisecond window; needs a mounted flag. | reject |
| BH8/EC5 | The paste bound counts a leading BOM | low | `text.ts`: the check runs before the strip; a direct correction (check `body.length`). | patch |
| BH6/EC6/BH7 | A valid paste of at most 15 000 words but over 300 000 characters gets `err.tooLong`, whose text names words | low | Needs an average above 20 characters per word; the bound and the "no new keys" rule are frozen intent. | reject |
| BH5 | `.txt` upload has no character bound | false | Files are capped at 10 MB and parsed in a Worker (`extract/client.ts:6-12`); the intent targets the main-thread paste. | reject |
| BH9 | D-19 lists the kept fields without `sourceType` (and still says `archived` is kept, superseded by D-30) | low | `deviations.md:27`; Story 5.3 reconciles from the rows. Direct doc correction. | patch |
| BH10 | The spec is not in the reviewed diff | false | By design: the spec is the claims file for the edge-case layer. | reject |
| BH11 | The pytest does not cover `SIMPLER_TIMEOUT_S=""` | low | `.env.example:6` ships the empty value, so `or 15` is the path Docker runs. Direct test addition. | patch |
| BH12 | The e2e does not assert Round 1 `abandoned` or close the second tab | low | Abandon on 'Ny runde' is asserted at `round.spec.ts:1376`; Playwright closes the context's pages. | reject |
| BH13 | The failed-re-read Vitest mixes two scenarios with `mockReset` in one `it` | low | `NoteOverview.test.tsx:236-262`; a direct split into `it.each`. | patch |
| EC7 | A failed re-read still pushes | false | Frozen matrix: "A failed re-read opens the Round URL as before". | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck).

**Manual checks:**
- Start at 1280 px: paste over 300 000 characters (for example a generated string) and press 'Lag kort og quiz'. `err.tooLong` shows at once under the field, gets focus, the text stays, and the tab does not freeze.
- Same at 320 px: the error wraps with no horizontal scroll.
- Stale banner, in two tabs on the same Note with an interrupted Round: in tab B, 'Ny runde'. In tab A, 'Fortsett'. No `note.missing`: Notatoversikt reloads in place without the banner.
