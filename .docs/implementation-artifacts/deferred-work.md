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

- source_spec: `.docs/implementation-artifacts/spec-3-7-robust-storage.md`
  summary: Before the first `schemaVersion` bump, make records with a newer version than the running code be skipped (not listed, not reset, not overwritten by `saveGeneratedNote`) instead of reset.
  evidence: Review pass 1 BH1/EC4 on Story 3.7. `migrateRecord` returns a newer record unchanged, Zod rejects it and `listNotes` / `resetNoteIfInvalid` delete the Note, so a tab or a rollback running older code deletes data written by newer code. No bump is planned before delivery (AD-10: optional fields never bump), so this only matters in the story that first bumps `schemaVersion`; do it there (Tor, 2026-11-30, option C; D-32).

- source_spec: `.docs/implementation-artifacts/spec-fix-gate-waits-for-status.md`
  summary: Add tests for the status wait beyond the logic already covered: a component test for `AppSettingsProvider.waitForStatus` (settles once, not on a Strict Mode abort), an e2e where status never answers (wait, then `err.noKey`), an e2e that Demo Mode and a missing Consent do not wait, and a second drop during the wait being ignored.
  evidence: Blind Hunter review of the fix; `gateNeedsStatus` (web/api/studySet.test.ts) and `fetchStatus` timeout (web/api/status.test.ts) are unit-tested, the three race e2e tests fail on the old code, but these paths have no direct test.

- source_spec: `.docs/implementation-artifacts/spec-fix-retro3-item-18-simpler-mode-from-note.md`
  summary: Note in AD-20 (ARCHITECTURE-SPINE.md) and `spec-3-6-explain-simpler.md` that Explain Simpler takes its mode from the Note key (`isDemoKey`), not from the Demo Mode setting.
  evidence: Blind Hunter on the item-18 fix (low). AD-20 and spec 3.6 still describe `sendMode(readSettings())` / `gateNeedsStatus` for Simpler; a reader would assume the setting decides. Spec and architecture edits are out of scope for a fix PR.

- source_spec: `.docs/implementation-artifacts/spec-retro3-item-21-e2e-helpers.md`
  summary: In Story 4.3 (the next route page, `/arkiv`), extract the shared route-page loading (`loadRecords` / live flag / `setSession`) that `app/notat/[noteHash]/page.tsx`, `runde/[roundId]/page.tsx` and `resultat/page.tsx` each copy, and align their handling of a failed progress read.
  evidence: The app-code half of `epic-2-retro-item-16` (epic-2 retro F7, duplication map). Item 16 is closed by retro3 item 21, which covered only the e2e-helper half; this entry keeps the other half from being lost.

- source_spec: none
  summary: `epic-3-retro-item-17`: make the per-Note reset consistent (saveGeneratedNote, startRound sibling Rounds, Notatoversikt, missing current Study Set, mode-scoped reset count, newer schemaVersion skipped) with the listed tests, before Story 4.5.
  evidence: Split from the combined item-17 + item-20 build request (Tor, 2026-12-01). Item 20 (split `web/storage/db.ts`) goes first as a module split (plus the memoryDb transaction queue) so item 17 lands on the new reset module.

- source_spec: `.docs/implementation-artifacts/spec-retro3-item-17-reset-consistency.md`
  summary: In the story that first bumps `schemaVersion`, make `startRound`, `recordAnswer` and `reopenStoredNote` refuse a Note that `invalidNoteHashes` marks skipped (a newer record), so older code never writes into it.
  evidence: Item-17 review (BH, ECH, VG): those paths still act on the v1 rows of a skipped Note (e.g. `startRound` overwrites a newer progress row with `new`, `reopenStoredNote` un-archives it). Unreachable before a bump, and the item-17 intent kept them out of scope.
