# Epic 4 Context: Should extras (cut by 2026-12-06)

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Add the optional "Should" features to the finished Core/Then app: keyboard shortcuts, Importance Level, Arkiv (archive/restore/delete), Kveldsmodus (dark mode), progress export/import, and Panic Mode. Each story is independent and cuttable. Each ships behind its own boolean flag, so any story not done by the fixed Should cutoff (2026-12-06) leaves its flag `false` and its entry point hidden, never dead. Epic 4 is first in the cut order. Start a story only if the Core loop (Epic 2, M2) was finished early. Build the stories in the order listed below (reverse cut order).

## Stories

- Story 4.1: Keyboard shortcuts for Flashcards and Quiz
- Story 4.2: Importance Level on Notes
- Story 4.3: Arkiv: archive, restore and permanent delete
- Story 4.4: Kveldsmodus (dark mode)
- Story 4.5: Export and import progress
- Story 4.6: Panic Mode «Eksamen om en time»

## Requirements & Constraints

- **Flag discipline:** the completing story turns its flag on in its last commit. Every story's tests must also pass with its flag off. With the flag off, the feature has no visible entry point (button, menu item or settings row), and existing behaviour is unchanged.
- **Shortcuts:** Space reveals a Flashcard, 1 = 'Kunne det ikke', 2 = 'Kunne det', and 1–4 pick Quiz options A–D. A shortcut fires only when all of these hold: 'Hurtigtaster' is on (default on), no dialog or menu is open, focus is inside the relevant region, and focus is not on a button, link, checkbox or text field. A handled Space never scrolls. Keys that do not apply in the current state do nothing. This meets WCAG 2.1.4 (shortcuts are scoped and can be turned off).
- **Importance Level:** values 1–3, default 2. The list is ordered by level (1 first), then by last practised (most recent first). The level affects only list order, never Rounds or Readiness. The order survives a reload.
- **Arkiv:** archiving needs no confirmation (it is reversible) and keeps all history. Permanent delete exists only in Arkiv. It confirms by default; the warning can be turned off with 'Ikke spør igjen' in the dialog or with the setting in Innstillinger › Sletting. A deleted Note must leave no record in any store.
- **Dark mode:** the theme follows `prefers-color-scheme` until the user picks one manually; the manual choice is persisted and wins. The layout is identical in both themes. Playwright + axe must find no serious or critical violations in either theme, and the DESIGN.md contrast pairs must hold.
- **Export/import:** a corrupt, incompatible or tampered file → `import.invalid`, and existing progress stays untouched. The round trip export → delete → import must restore identical Mastery and Rounds.
- **Panic Mode:** the Round holds the 10 eligible concepts with the best Centrality Rank (all of them if fewer), ordered shaky → new → known. Items per concept follow the normal Round rule. After that it behaves exactly like a normal Round. It is not offered while an interrupted Round banner shows.
- **Cross-cutting:** every UI string comes from Microcopy keys in `messages.ts` (informal bokmål, no exclamation marks). Colour is never the only cue. Touch targets are ≥ 44 × 44 px, including the importance select, 'Arkiver', 'Mer' and the theme toggle. Every flow is usable from 320 px. Tests must run without an API key.

## Technical Decisions

- **Flags:** `web/features.ts` exports one boolean per feature: `shortcuts`, `importance`, `archive`, `darkMode`, `exportImport`, `panicMode`. The schema fields these features store (`notes.archived`, `notes.importanceLevel`) exist from the start, so no migration should be needed.
- **Storage boundary:** only `web/storage/` touches browser storage. Settings go in localStorage: theme, shortcuts on/off, and delete-warning / "Ikke spør igjen". Records go in IndexedDB stores `notes`, `studySets`, `conceptProgress` and `rounds`, each indexed by `noteHash`. Zod validates every record on read and on import.
- **Archive/delete:** both act on every record with that Note Hash, across all four stores, in one transaction. Opening a Note from Arkiv makes no Proxy call.
- **Mutation path:** UI event → pure `core/` function → persist via `storage/` → render. Panic composition is a pure function `core/composePanicRound(input)` with unit tests (≥ 10, < 10 and mixed states). It starts a Round through the same transaction as a normal Round start: the Round is written and the last-shown times are updated together.
- **Export format:** JSON `{format: "torsa-export", exportVersion: 1, note, studySet, conceptProgress, rounds}`, named after the Note title. It contains only the `VerifiedStudySet`. On import: Zod-validate, recompute the Note Hash from the Passages (it must match), re-run `verifyStudySet`, then replace that Note's records in one transaction. Note: the architecture spine lists the format without `rounds`, but the story and its round-trip test require `rounds`. Follow the story and record the deviation.
- **Theming:** `web/styles/tokens.css` defines `:root` (Lesesal) and `[data-theme="dark"]` (Kveldsmodus, the `-dark` tokens). Components use tokens only, never hex values, with CSS Modules per component. The inline pre-paint script in `app/layout.tsx` sets `data-theme` so no wrong theme flashes. While the flag is off, the theme is always light.
- **UI primitives:** Radix Dialog (delete confirm), DropdownMenu ('Mer' menu), Switch (settings toggles). No Tailwind.
- **New Microcopy:** `panic.start` ("Eksamen om en time: de {n} viktigste begrepene.") must be added to `messages.ts` and recorded in `.docs/deviations.md` so that EXPERIENCE.md is updated.

## UX & Interaction Patterns

- **Keyboard hints:** mono labels ('Mellomrom' via `kbd.space`), `aria-hidden`, with the shortcut exposed through `aria-keyshortcuts`. They are hidden when shortcuts are off or on touch-only devices.
- **Note row:** the title is a real link stretched over the row. The importance `<select>` ("1 – viktigst" / "2 – middels" / "3 – minst", name `importance.name`) and 'Arkiver' (`archive.button`, "Arkiver {tittel}") are sibling Tab stops, never inside the link. After a level change, focus stays on the same Note's select and `importance.changed` is announced politely.
- **Archive toast:** bottom centre, `role="status"`, shows `archive.toast` with 'Angre' / 'Vis arkiv'. It has no timer and is replaced by the next status. 'Angre' restores the Note and focuses its title.
- **Focus after archive/restore/delete:** focus moves to the next row's first control (the title link in 'Dine notater', 'Gjenopprett' in Arkiv). If the removed row was last, focus moves to the previous row; if the list is now empty, to the list's `h1`. Announce `archive.done` / `restore.done` / `delete.done`.
- **Delete dialog:** `delete.confirm` opens with initial focus on 'Avbryt'. Esc cancels, focus is trapped, and shortcuts are suppressed while it is open.
- **Arkiv screen:** reached from a link at the bottom of 'Dine notater'. Rows have no link and offer 'Gjenopprett' / 'Slett for godt'. When empty it shows `archive.empty`.
- **Theme toggle:** an icon button whose accessible name is `theme.toggle` ('Bytt til mørk modus' / 'Bytt til lys modus'). It sits in the top bar on desktop and in the 'Mer' menu below 768 px. Kveldsmodus uses sans chrome with uppercase tracked panel labels and a single soft shadow on the Flashcard, dialogs and toast. Note content stays serif in both themes.
- **Innstillinger:** sections Studier ('Hurtigtaster'), Lagring (export/import) and Sletting (delete-warning). Settings take effect immediately and are persisted.
- **Panic entry:** 'Eksamen om en time' is a secondary button beside 'Start runde' on Notatoversikt.

## Cross-Story Dependencies

- The stories depend only on earlier epics: Rounds, Flashcards and Quiz (Epic 2), and 'Dine notater', persistence and Readiness (Epic 3). With the flag off, shortcuts fall back to the Tab/Enter/Space button behaviour from Stories 2.2–2.3.
- Story 4.3 adds the 'Sletting' settings section. Story 4.5 adds 'Lagring' export/import, which `storage.warning` already points users to.
- The 'Mer' menu theme item (4.4) and the 'Hurtigtaster' row (4.1) must stay hidden while their flags are off.
- Epic 5 (README, planning-doc reconciliation, `.docs/deviations.md`) must record which Epic 4 stories shipped and which were cut.
