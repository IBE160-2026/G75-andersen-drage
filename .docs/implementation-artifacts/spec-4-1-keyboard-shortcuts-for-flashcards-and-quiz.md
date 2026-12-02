---
title: 'Story 4.1: Keyboard shortcuts for Flashcards and Quiz'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'dc72bc208ed300d98fa2a70de96051fbf26ae399'
context:
  - '{project-root}/.docs/implementation-artifacts/epic-4-context.md'
  - '{project-root}/.docs/standards/manual-checks.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Round needs Tab + Enter for every reveal, mark and answer, so keyboard students cannot keep a steady rhythm (Story 4.1, NFR-6 / WCAG 2.1.4, AD-17 `shortcuts`, UX-DR16, UX-DR32).

**Approach:** Behind `features.shortcuts`, a scoped keydown handler on the Round screen maps Space / 1 / 2 on a Flashcard and 1–4 on an unanswered Quiz Question to the existing button actions. 'Hurtigtaster' in Innstillinger › Studier turns it off (default on). Buttons with a shortcut show an `aria-hidden` mono hint and carry `aria-keyshortcuts`.

## Boundaries & Constraints

**Always:** A shortcut fires only when all hold: flag on; setting not `false`; no `[role=dialog]`, `[role=alertdialog]` or `[role=menu]` in the document; no Ctrl/Alt/Meta modifier; `event.repeat` false; focus is the Round `h1` (the 'Runde n' heading the Round mounts with; decided by Tor 2026-12-02 so the first card needs no Tab), the Item `h2` (`ITEM_HEADING_ID`) or inside the current Flashcard / Quiz `section`, and the focused element is not a button, link, input, select, textarea, `[role=checkbox|switch]` or contenteditable. A handled key calls `preventDefault()` (Space never scrolls). Shortcuts call the same handlers as the buttons, so the `pending` guards apply. All strings from `messages.ts`. Hints use tokens only (DESIGN.md › Keyboard hint: `mono`, 1 px border `line-strong`, `rounded-sm`, `ink-muted`; inside a primary button `on-accent`). Tests run without an API key.

**Never:** No global shortcuts outside the Round screen. No change to Tab/Enter/Space behaviour on the buttons. No hint or `aria-keyshortcuts` while shortcuts are inactive. No `waitForTimeout` in e2e. No new Microcopy outside the approved keys `settings.shortcuts`, `settings.shortcuts.desc`, `kbd.space`.

## I/O & Edge-Case Matrix

| Scenario | State | Key | Result |
|---|---|---|---|
| Round start | First card front, focus on the Round `h1` (as mounted) | Space | Card reveals, focus to answer, no scroll |
| Reveal | Card front, focus on `h2` | Space | Card reveals, focus to answer, no scroll |
| Mark | Card revealed, focus on answer | 1 / 2 | 'Kunne det ikke' / 'Kunne det' |
| Too early / late | Front: 1/2 · Back: Space | — | Nothing; key not prevented |
| Quiz | Unanswered, focus on `h2` | 1–4 | Option A–D (display order) chosen |
| Answered quiz | Feedback shown | 1–4 | Nothing |
| On a control | Focus on 'Snu kortet', 'Kilde: Pn' etc. | Space / 1 | Native behaviour only |
| Off / dialog / menu | Setting off, or Radix dialog / 'Mer' menu open | any | Native behaviour only |
| Pending | Mark saving | 2 | Ignored like the button |

</frozen-after-approval>

## Code Map

- `web/features.ts` -- `shortcuts: false`; turned on in the last commit.
- `web/storage/settings.ts` -- `SettingsSchema` (looseObject): add `shortcuts: z.boolean().optional()`, absent = on.
- `web/components/AppSettings/AppSettings.tsx` -- add `setShortcuts(on)` like `setDeleteWarning` (via `update`).
- `web/components/DemoSettings/DemoSettings.tsx` -- Studier section; add the 'Hurtigtaster' Switch row (label + desc, visible `toggle.on/off`) after Demomodus, rendered only with the flag on. Copy the `DeleteSettings` row pattern.
- `web/i18n/messages.ts` -- add approved EXPERIENCE.md keys: `settings.shortcuts` 'Hurtigtaster', `settings.shortcuts.desc` "Mellomrom snur kortet, 1 og 2 merker det, 1–4 velger svar i quizen.", `kbd.space` 'Mellomrom'.
- `web/components/Round/Round.tsx` -- owns `revealedId`, `mark()`, `answer()`, `ITEM_HEADING_ID` (the `h2` sits in the progress line, outside the `section`). Attach the handler here; pass `shortcuts: boolean` down.
- `web/components/Flashcard/Flashcard.tsx`, `web/components/QuizQuestion/QuizQuestion.tsx` -- `section` regions; add hints, `aria-keyshortcuts`, `tabIndex={-1}` on the section when active, a `data-shortcut-region` marker.
- `web/components/Button/Button.tsx` -- passes rest props; no change needed.
- `e2e/seed.ts` -- `startDemoRound`, `playRoundToResult`, `axeBlocking`; `e2e/round.spec.ts` for Round selectors; `e2e/importance.spec.ts` for the flag-off branch pattern.
- Tests mocking flags: `vi.mock("../../features", () => ({ features: flags }))` (see `AppSettings.test.tsx`). `web/core/tokens.test.ts` pins shipped flags.

## Tasks & Acceptance

**Execution:**
- [x] `web/core/shortcuts.ts` (+ `.test.ts`) -- pure `shortcutAction(key, item)` → `{type:"reveal"} | {type:"mark", knew} | {type:"answer", displayIndex} | null` for item `{kind:"card", revealed} | {kind:"quiz", answered, optionCount}`; unit-test every matrix row.
- [x] `web/components/Round/useShortcuts.ts` (+ test) -- document keydown listener, active only when `features.shortcuts && settings.shortcuts !== false`; applies the Always conditions (DOM checks here), then `shortcutAction`; `preventDefault` only when an action results.
- [x] `web/components/Kbd/Kbd.tsx` + `Kbd.module.css` -- `<span aria-hidden="true">` hint; hidden under `@media (hover: none) and (pointer: coarse)`; primary-button variant via `[data-variant="primary"] &`.
- [x] `web/components/Flashcard/Flashcard.tsx`, `QuizQuestion.tsx` (+ tests) -- `shortcuts` prop: hints ('Snu kortet' `kbd.space`, marks 1 / 2, unanswered options 1–4) and `aria-keyshortcuts` ("Space", "1"…"4") only when true; section `tabIndex={-1}` when true.
- [x] `web/components/Round/Round.tsx` -- wire the hook to `setRevealedId` / `mark` / `answer` (map `displayIndex` through the display order); pass `shortcuts`.
- [x] `web/storage/settings.ts`, `AppSettings.tsx`, `DemoSettings.tsx`, `messages.ts` (+ tests) -- setting, setter, row, keys.
- [x] `e2e/shortcuts.spec.ts` -- demo Round: Space → 2 → Space loop through all cards without Tab; quiz 1–4 picks; Space on 'Snu kortet' focused only activates the button once; setting off → keys do nothing and no hints; 'Mer' menu open → no fire; axe no serious/critical; flag-off branch: no row, no hints.
- [x] `web/features.ts`, `web/core/tokens.test.ts` -- last commit: flag on.

**Acceptance Criteria:**
- Given flag on and 'Hurtigtaster' toggled in Innstillinger › Studier, when I return to a Round, then the change applies at once and survives reload (localStorage `torsa.settings.shortcuts`).
- Given shortcuts active on a non-touch device, when Flashcard/Quiz buttons render, then hints show and carry `aria-hidden`; the button has `aria-keyshortcuts`.
- Given `features.shortcuts` false, when a Round renders, then no key fires, no hint shows, no `aria-keyshortcuts`, no 'Hurtigtaster' row; buttons work by Tab/Enter/Space as in Stories 2.2–2.3; the full suite passes.

## Carried items

- `issues.md` 2026-11-12 ux-design: cut and hide unfinished Should features by 2026-12-06. Covered: this story ships `shortcuts` on before the cutoff; the item stays open for Epic 5.
- `deferred-work.md` and `sprint-status.yaml` open `action_items`: searched for `4.1`, `4-1`, `NFR-6`, `shortcut`, `keyboard`, `Epic 4`. None found.

## Implementation Notes

- `useShortcuts` (`web/components/Round/useShortcuts.ts`) reads the shown Item and the run callback from a ref at key time, so the document listener is attached once per activation. `inShortcutScope` holds the DOM checks; `core/shortcuts.ts` the pure key map.
- Flashcard: the answer is now focused whenever `revealed` turns true on a mounted card (button or Space), replacing the button-only `justRevealed` flag; a card that mounts already revealed (return from the mobile 'Kilde' tab) still gets no focus.
- `RoundScreen.test.tsx` and `QuizQuestion.test.tsx` mock `features.shortcuts: false`, so they keep pinning the Story 2.2–2.3 button behaviour with the flag on; `Round/useShortcuts.test.tsx` covers the flag-on behaviour.
- Kbd inside a pending (`aria-disabled`) button takes `ink-disabled` / `line`, since a pending primary loses its accent fill (D-40).
- Round start (Tor, 2026-12-02, frozen block updated): the Round `h1` now has the id `round-heading` (new optional `id` prop on `ScreenHeading`; Story 2.1 mount focus unchanged) and `inShortcutScope` takes both heading ids, so Space on the mounted `h1` reveals the first card. The unit test that pinned "h1 does nothing" became the Round start case (body still does nothing); the e2e loop starts from the mounted `h1` focus with no programmatic focus, so the whole Round runs without Tab.
- Commits: the flag-on commit e916b8d is followed by flag-on fixes (f6b7f07, Round `h1` in scope, and the review-fix commit after it); the flag-off state was verified at a3da324.
- Manual checks (Tor, 2026-12-02, `web` image rebuilt from the story branch): 1 keyboard-only loop from the Round h1, quiz 1–4, visible focus, no scroll P; 2 native behaviour on 'Kilde'/'Snu kortet', 'Mer' menu open + 1 does nothing P; 3 'Hurtigtaster' at 320 px, off = no hints and no keys P; 4 hints visible in Kveldsmodus P; 5 no hints under touch emulation P.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind, edge, verif | Pending quiz options keep the normal hint colours: `[data-variant][aria-disabled] .kbd` misses raw option buttons (no `data-variant`) | low | Only `Button.tsx` sets `data-variant`; options are raw `<button>` with `buttonClass`; D-40 claims disabled colours for pending buttons | patch (fixed 582c1b2) |
| 2 | blind, edge | Shift+Space (native scroll-up) reveals the card and is prevented | low | `inShortcutScope` checks ctrl/alt/meta/repeat only; Shift+1..4 give `!"#¤` so only Space is affected | patch (fixed 582c1b2) |
| 3 | blind, edge | `latest` ref refreshed in a passive effect; a key between commit and effect sees the old Item | low | Window is between commit and paint; in-scope focus there is rare (answer/section unmount with the Item, focus drops to body), but the h1 persists; `useLayoutEffect` is a one-word fix | patch (fixed 582c1b2) |
| 4 | blind | e2e 'Mer' menu test passes on the focus check alone, never on the overlay check | low | Radix moves focus into the menu; the overlay check is covered by the unit test (`it.each` dialog/alertdialog/menu); forcing focus out of an open Radix menu closes it, so the e2e fix is not a direct correction | reject |
| 5 | blind | e2e "Space on 'Snu kortet' activates it once" does not measure once | low | Test only asserts the answer is focused; `trackSpace`/`lastSpace` exist for a direct check | patch (fixed 582c1b2) |
| 6 | blind | Unit test "On a control" asserts 'Kilde' only `if (link)` | low | Conditional `expect` can silently skip | patch (fixed 582c1b2) |
| 7 | blind | Flag-off e2e test is always skipped | false | Project pattern (Stories 4.2–4.6): flag-off branch runs when the flag is off; it ran green before the flag commit | reject |
| 8 | blind | No shortcut to advance after a quiz answer | false | Intent defines only Space/1/2/1–4 (epics.md Story 4.1, EXPERIENCE.md › Shortcuts); advance is out of scope | reject |
| 9 | blind, verif | `runShortcut` checks `!pending` for answers but not marks | false | Both `mark()` and `answer()` guard with `pendingRef`; the extra check is redundant, not wrong | reject |
| 10 | blind | D-1 still `planned` although the flag ships on | low | `.docs/deviations.md` row D-1 status `planned`; status legend says built = `done` | patch (fixed 582c1b2) |
| 11 | blind | D-40 `done` while DESIGN.md/mockup unchanged | false | Status legend: `done` = in the app, planning doc still to update (Story 5.3) | reject |
| 12 | blind | Spec and sprint-status uncommitted | false | Workflow commits them in the finalize step | reject |
| 13 | blind | `OVERLAY` selector misses native `<dialog>` / `aria-modal` | false | App has no native dialogs; all overlays are Radix and unmount on close | reject |
| 14 | blind | No e2e for hints in Kveldsmodus or touch-only | false | Covered by the spec's manual checks (contrast in Kveldsmodus, touch emulation); axe cannot judge the media query | reject |
| 15 | self | Flag-on commit `e916b8d` is not the last commit (h1 follow-up `f6b7f07` came after) | low | Epic rule "flag on in last commit"; the later commits are flag-on fixes, the flag-off state was verified at `a3da324` | reject (noted in Implementation Notes) |

## Design Notes

The Item `h2` is outside the `section`, and focus lands on it after every advance, so the scope test is "`h2` or inside `[data-shortcut-region]`". The section gets `tabIndex={-1}` so a mouse click on card text keeps focus in the region instead of `body`. Quiz hints show only while unanswered, since 1–4 do nothing afterwards (the mockup shows them on answered options; deviation from `key-quiz.html`, record in `.docs/deviations.md`). Touch-only devices hide hints but keep `aria-keyshortcuts`, since a hardware keyboard may still be attached.

## Verification

**Commands:**
- `docker compose --profile test build; docker compose run --rm test` -- expected: unit, typecheck, lint and e2e pass, with the flag on and (before the last commit) off.

**Manual checks:**
- Round on a demo Note, keyboard only, desktop width: Space → 2 → Space through every card without Tab; quiz 1–4; visible focus on the `h2` and the revealed answer; page never scrolls on Space.
- Same Round with focus on 'Kilde: Pn' and on 'Snu kortet': Space/1/2 do only the native thing; open 'Mer' (narrow width) and press 1 → nothing.
- Innstillinger › Studier at 320 px: 'Hurtigtaster' row fits, Switch ≥ 44 px, 'På'/'Av' visible; turn off → hints gone in the Round and keys do nothing.
- Hints in Kveldsmodus: border and text visible on primary and secondary buttons.
- Touch emulation (DevTools, touch-only): no hints.
