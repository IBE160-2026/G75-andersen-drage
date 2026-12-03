---
title: 'Story 5.2: Manual keyboard and accessibility check'
type: 'chore'
created: '2026-12-03'
baseline_commit: '729539bca6f0409700cba147c9a2cc2232c05d93'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** NFR-6 promises a documented manual keyboard checklist that walks UJ-1 without a mouse. UX-DR35 adds 320 px, 200 % zoom and non-color cues. Today there are only narrow per-epic passes (`.docs/qa/epic-1-manual-pass.md` and others) in Chromium. Nothing covers Firefox, zoom, forced colors or a screen reader. The README cannot link to a completed checklist.

**Approach:** Write `.docs/qa/keyboard-checklist.md` in the format of the existing manual passes. It lists one row per UJ-1 step, with the action, the keys and the expected focus target taken from EXPERIENCE.md › Accessibility Floor and the code. Tor runs it by hand and records P/F. Every F is fixed in a story-scoped PR or recorded as a GitHub issue linked from the checklist. The README then links the completed checklist with its run date.

## Boundaries & Constraints

**Always:**
- Decision (Tor, 2026-12-03): the checklist covers UJ-1 in full, plus a short "Other flows" section, keyboard + 320 px only: 'Dine notater' rows (importance select, 'Arkiver', 'Angre' toast), Arkiv (restore, delete dialog), Innstillinger (toggles, export/import), 'Eksamen om en time', the 'Mer' menu.
- Decision (Tor, 2026-12-03): reduced matrix. Chromium: keyboard (desktop), 320 px, 200 % zoom, forced colors. Firefox: keyboard (desktop), 200 % zoom. Record it as deviation D-44 (Story 5.2 AC 2; reason: forced colors and 320 px come from the same CSS in both engines).
- Expected focus targets come from EXPERIENCE.md › Accessibility Floor › Focus management and Page structure, checked against the code (Code Map). Where the two disagree, the checklist states what the app does and flags the row for Tor.
- Setup section like `epic-1-manual-pass.md`: build from the current branch, fresh profile, keys allowed, how to set 320 px, 200 % zoom and forced colors in each browser, and how to install NVDA. NVDA is not installed on Tor's machine; the portable copy is enough.
- The upload step uses a reference note from `reference-notes/` through 'Velg fil' with the keyboard, live key from `.env`. Re-uploading the same file in the same profile hits the cache (Story 3.3), so each profile makes at most one live call.
- A serious failure blocks delivery: it gets a fix PR before 5.4, not an issue.
- The checklist states the build commit, browser versions, run date and runner in its header.

**Never:**
- No app-code change in the checklist PR. Fixes go in their own story-scoped PRs (`fix/5-2-...`), each with `bmad-code-review` and a `.docs/qa-log.md` entry.
- No Playwright or axe automation added as part of this story. Manual judgment is the point.
- Do not copy expected text from the mockups; they predate the app (spine Known drift 13).

</frozen-after-approval>

## Code Map

- `.docs/qa/epic-1-manual-pass.md` -- format to copy: Setup, numbered tables, P/F per column, Findings.
- EXPERIENCE.md › Page structure (title, `h1` per screen), Interaction Primitives (shortcuts, reference jump, Esc), Accessibility Floor (focus rules, reflow, 44 px targets), Key Flows › UJ-1 (the nine steps and the failure path).
- `web/components/Screen/Screen.tsx:44-55` -- focuses the `h1` on screen change (not while a dialog is open); the first Tab from the `h1` goes to the skip link.
- `web/components/ConsentDialog/ConsentDialog.tsx` -- Radix dialog; Esc and outside click are blocked; first focus is 'Les mer' (`consent.more`), then 'Nei takk, vis demo' and 'Jeg forstår, fortsett'; on close, `restoreFocus()` moves focus to the `h1`.
- `web/components/Generating/Generating.tsx:158-160` -- error message focused on failure; `h1` refocused on retry.
- `web/components/Flashcard/Flashcard.tsx:71` -- focuses the answer on reveal. `web/components/Round/Round.tsx:110` -- focuses the Item heading `h2` on Item change.
- `web/components/ReferenceJump/ReferenceJump.tsx:59-67` -- Passage focus on jump, return to the reference.
- `web/components/StudyLayout/StudyLayout.tsx:95-136` -- below 768 px: 'Studier'/'Kilde' tabs with manual activation; the source region is one Tab stop.
- `web/components/Result/Result.tsx` -- `h1` "Resultat" is described by the score paragraph.
- `web/components/TopBar/TopBar.tsx:103` -- 'Mer' menu focus return. Note: `deferred-work.md` says Radix's modal menu hides the page with `aria-hidden` (axe `aria-hidden-focus`); the NVDA rows note it if it is audible.
- `README.md:219` -- the "Manuelle testpass" bullet; add the checklist link and run date here.
- `.docs/deviations.md` -- next free id D-44; follow the row format of D-42/D-43.

## Tasks & Acceptance

**Execution:**
- [x] `.docs/qa/keyboard-checklist.md` -- write Setup; one table per UJ-1 step (Consent → Start/upload → Genererer, including the offline failure → Notatoversikt → Flashcards, including 'Forklar enklere' → Quiz → Resultat → reference jump and Esc/return on desktop and in the 320 px 'Kilde' tab → 'Ny runde' / 'Tilbake til oversikten'), with the six columns of the matrix decision; an NVDA table (Consent, a Flashcard front and reveal, a Quiz answer with the live feedback, Resultat score); a non-color table (Quote ring, ✓/✗ and "Feil:", mastery chips in forced colors); a Findings table (id, row, browser/mode, severity, fix PR or issue link) -- NFR-6, UX-DR35.
- [x] `.docs/deviations.md` -- D-44: the reduced matrix, with reason; mark EXPERIENCE.md/epics.md as not changed (the AC stays, the deviation explains the run).
- [x] Tor runs the checklist -- record P/F, versions, commit and date in the file.
- [x] Each F -- fix PR (`fix/5-2-<slug>`) or GitHub issue; link it in Findings; add the defect to `.docs/qa-log.md`.
- [x] `README.md` -- under Dokumentasjon, link `.docs/qa/keyboard-checklist.md` with its run date -- carried item.
- [x] `.logs/lysebo/issues.md` -- tick the 2026-12-03 story-5-3 item when the README link lands.

**Acceptance Criteria:**
- Given the checklist, when read, then every UJ-1 step has the action, the keys and the expected focus target, and the header names the commit, browsers, date and runner.
- Given Tor's run, when it is finished, then every cell is P or F, and every F has a linked fix PR or issue; no serious F is left open.
- Given the README, when read, then Dokumentasjon links the completed checklist and states the date it was run.

## Carried items

- `issues.md` 2026-12-03 story-5-3: "Story 5.2: legg lenken til tastatursjekklisten (med kjøredato) inn i README › Dokumentasjon". Carried: README task and AC 3.
- Searched `deferred-work.md` and the open `action_items` in `sprint-status.yaml` for 5.2, NFR-6, NFR-7 and UX-DR35. None found. Related but not named: `deferred-work.md` 'Mer' `modal={false}` (Story 4.4) and `issues.md` 2026-11-22 story-1-2 (missing e2e for focus return to 'Mer'). Both stay where they are; the 'Mer' rows in the checklist give Tor data for the first one.

## Implementation Notes

- Implemented directly in the planning session (no subagent): the investigation was already in context.
- Checklist rows were checked against the code, which corrected four drafts: the Consent text is "Notatet ditt sendes …"; the top bar holds only the brand link, 'Innstillinger' and the theme toggle ('Mer' below 768 px); on a turned card the Tab order is "Kilde" → 'Kunne det ikke' → 'Kunne det' → 'Forklar enklere'; the Item `h2` is `tabindex="-1"`, so the Quiz shortcut row starts from the focus the advance gives, not from Shift+Tab.
- 200 % zoom on a 1280 px window is 640 CSS px, below the 768 px breakpoint, so the zoom columns test the tab layout.
- The device toolbar emulates touch, which hides the keyboard hints in C320; the rows say so.
- README: the link is in now, with "not run yet". The run date replaces that text after Tor's run (the README task stays open until then).
- Left for Tor: the run itself, the Findings (fix PRs or issues, `.docs/qa-log.md`), the run date in the README and the `issues.md` tick.
- 2026-12-03: Tor ran every column (C, C320, CZ, CF, F, FZ), section 9, the NVDA pass and Other flows, walked through row by row with Claude. Every cell P or —; no F, so no fix PR, issue or qa-log entry. One observation (O1, re-sort with one Note) closed in C320. Two checklist rows were corrected during the run (theme toggle is icon-only on desktop; offline via DevTools › Network conditions). README states the run date.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind, edge | Rows 4.1 / 7.2 omit the first-Tab skip-link redirect | medium | `Screen.tsx:46-55` sends the first Tab from any screen's `h1` to the skip link; a correct app would get F. | patch (general note + rows) |
| 2 | blind | Private windows of one browser share a session | medium | Chromium incognito and Firefox private windows share storage while any is open; a later column would inherit Consent and the Note. | patch (Setup 2: close all first) |
| 3 | blind, edge | README overstates the matrix and NVDA coverage | medium | README named Firefox at 320 px / forced colors and NVDA over all of UJ-1; D-44 leaves those out. | patch |
| 4 | blind, edge | D-44 status `done` means "doc still to update" | low | `deviations.md` legend; no doc changes. | patch (`reconciled`) |
| 5 | blind | D-44 rationale ignores engine differences | low | Forced colors and font metrics differ per engine. | patch (risk stated as accepted) |
| 6 | blind | C320 emulates touch, so hints are hidden | low | Device toolbar's default device type is touch. | patch (device type Desktop) |
| 7 | blind | "Announced" rows unverifiable without a screen reader | low | Only section 10 runs NVDA. | patch (general note) |
| 8 | blind, edge | Failure path: no back-online step, 'Prøv igjen' focus untested, no route to Start | low | `Generating.tsx:158-160` refocuses the `h1` on retry; section 11 needs the network. | patch (3.3-3.6) |
| 9 | edge | 6.2 may hit a right answer by chance | low | One in four. | patch (use the next question) |
| 10 | blind, edge | NVDA pass needs a Note in a fresh window | low | 10.2-10.4 need a Round. | patch (Demo Round after 10.1) |
| 11 | blind | 11.7 omits 'Ikke spør igjen', 'Slett' and the row rule | low | `messages.ts` `delete.*`; `arkiv/page.tsx:160-174`. | patch |
| 12 | blind | Severity scale does not map to the qa-log scale | low | qa-log uses high/medium/low. | patch |
| 13 | blind | Header lacks contrast theme, OS and resolution | low | Setup allows two themes. | patch |
| 14 | edge | Rounds may have too few Items for 5.3/5.4/6.4 | low | A Study Set has at least 5 Key Concepts, each with Items; a Round has well over 3 cards. | reject |
| 15 | blind | Spec Intent omits DR-7 / DR-8 | low | Fix edits this build's spec; the checklist now names DR-7. | reject |
| 16 | blind | Row 9.1 "every control above" too vague | low | The rows above it each name their controls; 9.1 is a summary check. | reject |
| 17 | verification-gap | No gaps | — | — | — |

## Verification

**Commands:**
- `docker compose up -d --build proxy web` -- expected: app at <http://localhost:3000> built from the branch (AGENTS.md pitfall: rebuild first).

**Manual checks:**
- The checklist itself is the manual check. Tor runs every table, in the browsers and modes of the matrix decision, and records P/F in `.docs/qa/keyboard-checklist.md`.
