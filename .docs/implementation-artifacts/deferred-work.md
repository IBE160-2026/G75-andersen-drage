# Deferred Work

- source_spec: `.docs/implementation-artifacts/spec-1-1-one-command-start.md`
  summary: Strengthen the lazy-provider test so a provider built at import or lifespan with a key set is detected.
  evidence: `proxy/tests/test_status.py` clears the `get_provider` cache after `app.main` is imported and never enters lifespan (`TestClient` without `with`); rework when Story 1.6 changes `llm.py`.

- source_spec: `.docs/implementation-artifacts/spec-1-3-consent-gate.md`
  summary: Add pre-hydration e2e checks that the pre-paint script sets `data-consent` to `declined` and `unset` (invalid or newer stored settings), not only `accepted`.
  evidence: `e2e/consent.spec.ts` observes `data-consent` before hydration only for `accepted`; the `declined`/`unset` assertions run after `AppSettingsProvider` rewrites the attribute, so drift between the inline script and `storage/settings.ts` goes unnoticed. Add when CSS or a story starts depending on the pre-paint value.

- source_spec: `.docs/implementation-artifacts/spec-1-5-upload-docx-pdf.md`
  summary: PDFs whose fonts lack a ToUnicode map may extract as garbage glyphs that pass every FR-3 check and would be sent to the AI.
  evidence: Review pass 1 EC4 (maybe-false). Settle it by extracting a sample of real student PDFs and checking the share of letters; if garbage appears, add a letter-ratio check mapped to err.unreadable.

- source_spec: `.docs/implementation-artifacts/spec-1-6-proxy-study-set.md`
  summary: MAX_OUTPUT_TOKENS = 16 000 may not fit in the 40 s attempt timeout, so a long valid Study Set could time out (504) instead of finishing.
  evidence: Review pass 1 BH2 (maybe-false). Not settled in Story 1.13 (epic-1 retro A6); now an AC of Story 5.1. Settle it there by measuring real output tokens and tokens per second on the reference notes, then size MAX_OUTPUT_TOKENS and the prompt's field lengths to finish well inside 40 s (NFR-4).

- source_spec: `.docs/implementation-artifacts/spec-fix-gate-waits-for-status.md`
  summary: Add tests for the status wait beyond the logic already covered: a component test for `AppSettingsProvider.waitForStatus` (settles once, not on a Strict Mode abort), an e2e where status never answers (wait, then `err.noKey`), an e2e that Demo Mode and a missing Consent do not wait, and a second drop during the wait being ignored.
  evidence: Blind Hunter review of the fix; `gateNeedsStatus` (web/api/studySet.test.ts) and `fetchStatus` timeout (web/api/status.test.ts) are unit-tested, the three race e2e tests fail on the old code, but these paths have no direct test.

- source_spec: `.docs/implementation-artifacts/spec-fix-retro3-item-18-simpler-mode-from-note.md`
  summary: Note in AD-20 (ARCHITECTURE-SPINE.md) and `spec-3-6-explain-simpler.md` that Explain Simpler takes its mode from the Note key (`isDemoKey`), not from the Demo Mode setting.
  evidence: Blind Hunter on the item-18 fix (low). AD-20 and spec 3.6 still describe `sendMode(readSettings())` / `gateNeedsStatus` for Simpler; a reader would assume the setting decides. Spec and architecture edits are out of scope for a fix PR.

- source_spec: `.docs/implementation-artifacts/spec-retro3-item-17-reset-consistency.md`
  summary: In the story that first bumps `schemaVersion`, make `startRound`, `recordAnswer` and `reopenStoredNote` refuse a Note that `invalidNoteHashes` marks skipped (a newer record), so older code never writes into it.
  evidence: Item-17 review (BH, ECH, VG): those paths still act on the v1 rows of a skipped Note (e.g. `startRound` overwrites a newer progress row with `new`, `reopenStoredNote` un-archives it). Unreachable before a bump, and the item-17 intent kept them out of scope.

- source_spec: `.docs/implementation-artifacts/spec-4-4-kveldsmodus-dark-mode.md`
  summary: With the 'Mer' menu open (below 768 px), a full-page axe run reports `aria-hidden-focus` on `#skip-link`, `header` and the layout, in both themes.
  evidence: Found in Story 4.4 review (BH7 patch). Radix's modal DropdownMenu sets `aria-hidden` on the page behind the menu; pre-existing since 'Mer' shipped (Story 1.2). The 4.4 test scopes axe to `[role="menu"]`. Settle by deciding whether `modal={false}` on `DropdownMenu.Root` in `web/components/TopBar/TopBar.tsx` is acceptable (it changes outside-click and focus behaviour).

- source_spec: `.docs/implementation-artifacts/spec-4-3-arkiv-archive-restore-and-permanent-delete.md`
  summary: In the story that first bumps `schemaVersion`, make `setArchived` refuse a Note with a newer child record (`refuseNewer`), like `deleteNote`, so older code never archives or restores it.
  evidence: Story 4.3 review (BH, ECH, VG): `setArchived` parses only the `notes` row. Unreachable before a bump (`listNotes` hides skipped Notes); same class as the item-17 entry for `startRound` / `reopenStoredNote`.

- source_spec: `.docs/implementation-artifacts/spec-5-1-measure-content-quality-on-the-reference-notes.md`
  summary: `web/scripts/export-simpler-items.ts` runs `verifyStudySet` on the Fixture's raw draft without the D-43 concept trim, so Fixtures carry Simpler entries (and `--simpler` makes model calls) for concepts the Proxy drops.
  evidence: Review of Story 5.1 (verification-gap layer). The committed `nb-smidig-scrum.md` Fixture has 21 raw concepts and 36 `simpler` entries, 10 of them for trimmed concepts; `export-simpler-items.test.ts:59-78` pins the untrimmed behaviour. Harmless today (Demo never asks for them); fix by trimming by `centralityRank` in `simplerItems` as `rules.py` does and testing against the trimmed set.

- source_spec: `.docs/implementation-artifacts/spec-5-3-complete-readme.md`
  summary: Story 5.3b: update the PRD, EXPERIENCE.md, DESIGN.md, the architecture spine and `epics.md` for every `done` row in `.docs/deviations.md` (D-1 to D-43) and set them `reconciled`; fill "Should-feature cuts" (none cut, all six flags `true`, flag-off e2e tests skipped in CI per epic-4 retro V1, flags kept by Tor's decision 2026-12-03); reconcile the D-37 export-list order; add the README line that the planning documents match the app.
  evidence: Split from Story 5.3 by Tor (2026-12-03): 41 of 43 deviations still `done`, about 43 000 words of planning documents; independent of the README. Carries `issues.md` items for D-2/D-34, D-23 read-through, D-36, D-37, D-38, D-39 and epic-4 retro V1.

- source_spec: `.docs/implementation-artifacts/spec-5-3b1-reconcile-ux-docs.md`
  summary: Story 5.3b-2: reconcile the PRD, the architecture spine and `epics.md` with every `done` deviation that names them (style: update the text with a `(D-n)` marker; PRD keeps dated notes), set rows `reconciled` when their last document is done, fill "Should-feature cuts" (none cut, six flags `true`, flags kept by Tor 2026-12-03, flag-off e2e tests skipped in CI per epic-4 retro V1, flag practice), add the AD-20 note from `deferred-work.md`, and add the README line that the planning documents match the app.
  evidence: Split from 5.3b by Tor (2026-12-03): two PRs, UX documents first (5.3b-1), then PRD, spine and epics (about 36 edits).

- source_spec: `.docs/implementation-artifacts/spec-5-3b1-reconcile-ux-docs.md`
  summary: The doc comment in `web/components/StorageSettings/StorageSettings.tsx:34-36` says the export picker lists "each group in the order of 'Dine notater' (`sortNotes`)"; the order is `sortNotes`, which differs from 'Dine notater' when importance is on (the D-37/D-41 wording fixed in 5.3b-1).
  evidence: Blind Hunter on 5.3b-1; 5.3b-1 forbids code changes. Fix the comment in the next code PR (bug fixes are allowed after the freeze).
