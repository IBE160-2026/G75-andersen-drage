---
title: 'Story 4.4: Kveldsmodus (dark mode)'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'e12217cc610f0f5aa43e9b2f2de709b8cdf676ff'
context:
  - '{project-root}/.docs/implementation-artifacts/epic-4-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The app only renders Lesesal (light). Students reading late have no dark theme, although the `-dark` tokens already sit in `tokens.css` and the pre-paint script hard-codes `data-theme="light"`.

**Approach:** Behind `features.darkMode`, the pre-paint script picks the theme from the stored choice, else `prefers-color-scheme`. A theme toggle (top bar from 768 px, 'Mer' menu below) flips it and persists the choice in settings. Kveldsmodus adds uppercase panel labels and one soft shadow on Flashcard and dialogs. The flag is set `true` in the last commit.

## Boundaries & Constraints

**Always:** Only `web/storage/settings.ts` writes localStorage; the pre-paint script reads the same key read-only, in try/catch. Components use tokens only (no hex, no raw `rgba` outside `tokens.css`). Layout is identical in both themes; only colour, chrome type and elevation change. Note content stays serif. Toggle is ≥ 44 × 44 px, its accessible name is `theme.toggle` for the target mode. Every test passes with the flag off and on.

**Never:** No toggle, menu item or dark rendering while the flag is off (theme always `light`). No "follow system" reset control. No Settings-screen row for the theme. No new component library. No shadow in Lesesal, and no shadow on anything but Flashcard, dialogs and (later) the toast.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| First open, OS dark | no `theme` in settings, `prefers-color-scheme: dark` | `data-theme="dark"` before paint | N/A |
| Manual choice wins | `theme: "light"`, OS dark | light; stays light after reload | N/A |
| OS changes, no choice | no `theme`, OS flips while open | follows the OS live | N/A |
| OS changes, choice set | `theme` stored | ignores the OS change | N/A |
| Bad stored value | `theme: "blue"` or corrupt JSON | falls back to OS preference | settings reader resets as today |
| Storage blocked | localStorage throws | OS preference; toggle still works for the session (memory fallback) | try/catch in pre-paint |
| Flag off | any stored `theme`, OS dark | always light, no toggle | N/A |

</frozen-after-approval>

## Code Map

- `web/features.ts` -- `darkMode: false`; `web/core/tokens.test.ts` `ON` set -- add `"darkMode"` in the flag commit.
- `web/app/layout.tsx` -- `PRE_PAINT` hard-codes `theme="light"`; build it from `features.darkMode`, `SETTINGS_KEY`, `SETTINGS_SCHEMA_VERSION` like the consent part.
- `web/storage/settings.ts` -- `SettingsSchema` (looseObject); add `theme: z.enum(["light","dark"]).optional()`. Absent = follow the OS.
- `web/components/AppSettings/AppSettings.tsx` -- context with `update(patch)`; add `theme` (current applied theme, read from `document.documentElement.dataset.theme` at mount) and `toggleTheme()`; owns the `matchMedia` change listener while no choice is stored.
- `web/components/TopBar/TopBar.tsx` + `.module.css` -- `.wide` (≥ 768 px) gets an icon button (sun/moon SVG, `aria-hidden`) before 'Innstillinger'; `.narrow` 'Mer' menu gets a second `DropdownMenu.Item` whose text is the same `theme.toggle` string. Reuse `buttonClass("ghost", …)` and `.menuItem`.
- `web/i18n/messages.ts` -- add `theme.toggle.dark` "Bytt til mørk modus" and `theme.toggle.light` "Bytt til lys modus" (EXPERIENCE.md `theme.toggle`, one key per target mode, like `toggle.on/off`).
- `web/styles/tokens.css` -- add `--elevation-card: none` / `0 8px 24px rgba(0,0,0,.35)` and `--typography-panel-label-text-transform: none` / `uppercase` (DESIGN.md › Elevation & Depth, panel-label-dark). `tokens.test.ts` only checks DESIGN.md tokens exist, so extras pass.
- `web/styles/global.css` -- `color-scheme` per theme so native controls and scrollbars match.
- `web/components/StudyLayout/StudyLayout.module.css` `.panelLabel`, `web/components/Flashcard/Flashcard.module.css` `.card`, `web/components/ConsentDialog/ConsentDialog.module.css` `.content` -- consume the two new tokens. No toast exists yet (Story 4.3 not built); 4.3 uses `--elevation-card`.
- `e2e/seed.ts` -- reuse `seedConsent`, `startDemoRound`, `playRoundToResult`, `axeBlocking`, `overflow`. Flag pattern: `e2e/round.spec.ts:1548` (`test.skip(features.x, …)`).

## Tasks & Acceptance

**Execution:**
- [x] `web/storage/settings.ts` (+ test) -- `theme` field; invalid value resets as other fields do.
- [x] `web/app/layout.tsx` (+ test of the script string or a pure helper) -- pre-paint: flag off → `light`; else valid stored `theme`, else `matchMedia('(prefers-color-scheme: dark)')`.
- [x] `web/components/AppSettings/AppSettings.tsx` (+ test) -- `theme`, `toggleTheme()` (writes `theme` via `update`, sets `dataset.theme`); live OS listener only while no `theme` is stored and the flag is on.
- [x] `web/i18n/messages.ts` -- the two keys.
- [x] `web/components/TopBar/TopBar.tsx`, `.module.css` (+ test) -- toggle in both variants behind the flag; menu item keeps 'Mer' focus on select (no navigation).
- [x] `web/styles/tokens.css`, `global.css`, the three module CSS files -- shadow, uppercase label, `color-scheme`.
- [x] `e2e/theme.spec.ts` -- with flag on: emulated dark OS → dark before any script runs (no flash: check `data-theme` on `domcontentloaded`); toggle at 1280 and 320 px flips, persists over reload, wins over OS; axe serious/critical = 0 and no horizontal overflow in dark for Start, Innstillinger, Demovelger, Consent dialog, Notatoversikt, Flashcard, Quiz, Resultat. Flag off: no toggle, light under dark OS.
- [x] `web/features.ts`, `web/core/tokens.test.ts` -- `darkMode: true`, last commit.

**Acceptance Criteria:**
- Given the flag is on and the toggle is pressed, then `data-theme` switches, the accessible name names the other mode, and the choice survives a reload.
- Given Kveldsmodus, when any screen renders, then it uses the `-dark` tokens, panel labels are uppercase and tracked, Flashcard and Consent dialog carry the single shadow, and element boxes match Lesesal.
- Given Playwright + axe in both themes, then no serious or critical violations; the DESIGN.md › Contrast pairs hold (already met by the token values; axe confirms).
- Given the flag is off, then no toggle exists and the theme is always light.

## Carried items

None found. Searched `deferred-work.md`, `.logs/lysebo/issues.md` (open) and `sprint-status.yaml` action_items (open) for `4.4`, `Epic 4`, `Kveldsmodus`, `dark`, `theme`, `AD-15`, `UX-DR34`.

## Design Notes

- Menu item text: the 'Mer' item uses the same `theme.toggle` string ("Bytt til mørk modus") instead of DESIGN.md's "Mørk modus: av". It names the action, matches the desktop button's accessible name, and needs no unapproved Microcopy. Record in `.docs/deviations.md`.
- No-flash test: `page.emulateMedia({ colorScheme: "dark" })` before `goto`, then read `document.documentElement.dataset.theme` in an `addInitScript` `DOMContentLoaded` handler.

## Implementation Notes

- The pre-paint script moved to a pure builder, `web/app/prePaint.ts` (`prePaintScript(darkMode)`), unit-tested by running the string against a fake document, localStorage and matchMedia. `e2e/shell.spec.ts` now looks for `.dataset.theme=` in `<head>` instead of the old literal.
- `AppSettings` imports `DARK_QUERY` from `app/prePaint.ts`, so both readers use one media query string. The OS listener re-syncs once on attach, then follows `change` events.
- With the flag on, the desktop theme toggle adds one Tab stop: `e2e/notat.spec.ts` (row keyboard test) and `e2e/shell.spec.ts` ('Mer' arrow keys) branch on `features.darkMode`.
- Glyph: sun in Lesesal, moon in Kveldsmodus (DESIGN.md › Theme toggle, read literally). Recorded with the menu text in `.docs/deviations.md` D-38.
- An invalid stored `theme` resets the whole settings object (existing reader rule), so the Consent gate shows again; `theme.spec.ts` asserts that.
- Review pass 1 patches (EC3/BH12c, VG1, BH7) applied; IMPL-1 deferred to `deferred-work.md`.
- Commits on `story/4-4-kveldsmodus-dark-mode`: `743c2dd` (feature, flag off), then the `darkMode: true` commit (last).
- Verified after the patches, images rebuilt: flag on -- `tsc --noEmit` green, Docker suite exit 0 (Playwright 212 passed / 3 skipped); flag off (`743c2dd`) -- Vitest 961, pytest 221, Playwright 205 passed / 10 skipped.
- Manual checks (Tor, 2026-12-02, images rebuilt from the story branch): 1 top bar toggle at 1280 px P; 2 'Mer' item at 320 px P; 3 Kveldsmodus screens at 320 and 1280 px P; 4 no light flash on reload P.

## Spec Change Log

## Review Triage Log

Pass 1 (blind BH, edge EC, verification-gap VG).

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| EC1 / BH1 | Pre-paint accepts a valid `theme` while another field is invalid; `readSettings` then resets and the effect follows the OS (flash); same for `data-consent` | low | Real, but needs hand-edited or corrupt settings; `data-consent` is re-set after mount (`AppSettings.tsx` effect). Fix duplicates the whole schema in the inline script | reject |
| EC2 | `MediaQueryList.addEventListener` missing in Safari < 14 crashes the provider | low | Real only on browsers from before 2020; fix adds a fallback branch | reject |
| EC3 / BH3 / VG-o1 | A tab following the OS keeps its OS theme after `update()` merges a `theme` another tab stored; listener detaches, `data-theme` mismatched until reload | low | Verified: the effect only returns when `settings.theme` is set and never applies it. Direct fix: apply the stored theme in that branch | patch |
| BH12c | `initialTheme` reads only the DOM; DOM and stored choice disagreeing at mount is not corrected | low | Same root cause and fix as EC3 | patch (with EC3) |
| VG1 | No test that Lesesal keeps no card/dialog shadow and no uppercase panel label | low | Pre-verified gap; only Kveldsmodus values asserted | patch |
| BH7 | 'Mer' menu never axe-checked in Kveldsmodus | low | Verified: `checkDark` is not called with the menu open; one-call test addition | patch |
| BH2 | No way back to "follow the system" | false | Excluded by intent (Never: no "follow system" reset control) | reject |
| BH4 / VG-o2 | `tokens.css` comment names a toast that does not exist | false | DESIGN.md › Toast: "dark adds the card shadow"; the comment states the token's intended users | reject |
| BH5 | Spec and sprint-status missing from the diff | false | Excluded from the review diff on purpose; both exist in the tree | reject |
| BH6 | e2e "stored choice wins over OS" assertion passes before a `change` event | low | Real weakness; the behaviour is asserted in `AppSettings.test.tsx` (listener count 0, `flipOs` ignored) | reject |
| BH8 | Flag-off e2e test is always skipped now | false | Same pattern as 4.5/4.6; the flag-off run was executed in implementation (Playwright 205 passed) | reject |
| BH9 | `TopBar.test.tsx` selectors depend on DOM order | low | No planned element joins `.wide`; no named breakage | reject |
| BH10 | `AppSettings` imports `DARK_QUERY` from `app/prePaint.ts` | low | Layering taste; no caller diverges | reject |
| BH11 | No `<meta name="theme-color">`, mobile browser chrome stays light | low | Not in DESIGN.md; needs a dynamic meta update | reject |
| BH12a/b | No unit test for listener removal on unmount or `matchMedia` throwing | low | Small surface; removal is one `return` line; throwing path only on exotic browsers | reject |
| IMPL-1 | Full-page axe with 'Mer' open reports `aria-hidden-focus` (Radix modal menu hides the page) | medium (unverified scope) | Found while applying BH7; occurs in both themes and predates this story; 4.4 test scopes axe to the menu | defer |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green with the flag on and with it off.
- `cd web && npx tsc --noEmit` -- expected: no errors.

**Manual checks:**
- Top bar at 1280 px, Dine notater: Tab reaches the theme toggle before 'Innstillinger', visible focus ring in both themes, Enter flips the theme, focus stays on the toggle.
- 'Mer' menu at 320 px: arrow keys reach the theme item, Enter flips the theme, Esc closes and focus returns to 'Mer'; no horizontal scroll, item ≥ 44 px.
- Kveldsmodus at 320 px and 1280 px: Notatoversikt (Kilde tab), a Flashcard after reveal, Quiz, Resultat and the Consent dialog read well; panel labels uppercase, Note text serif, card/dialog shadow visible.
- Reload with OS in dark and no stored choice: no light flash.
