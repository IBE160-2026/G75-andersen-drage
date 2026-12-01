# Retro3-tiltak 17: reset-konsistens

## 2026-12-01 kl. 20:16 — lysebo

### Oppgave
Start på epic-3-retro-item-17 (konsistent nullstilling per notat, før Story 4.5) som egen spec oppå den nye `web/storage/reset.ts` fra item 20.

### Plan
- bmad-build: ny branch `fix/retro3-item-17-reset-consistency` fra origin/main (Tor valgte det; PR #54 for item-20-done er egen).
- Spec: [spec-retro3-item-17-reset-consistency.md](../../.docs/implementation-artifacts/spec-retro3-item-17-reset-consistency.md). Tor valgte å beholde den samlet (~1950 tokens) og godkjente den med «Godkjenn og fortsett».
- Implementering i subagent, review i tre lag (Blind Hunter, Edge Case Hunter, Verification Gap), patcher via samme subagent.

### Resultat
- Én regel i `web/storage/reset.ts` (`invalidNoteHashes` → `{ reset, skipped }`, `resetNoteIfInvalid` → `"reset" | "skipped" | "kept"`). En post med nyere `schemaVersion` gjør at hele notatet hoppes over. Et manglende eller ugyldig gjeldende studiesett nullstiller notatet. `isNewerRecord` ligger i `records.ts`.
- `saveGeneratedNote` sletter ugyldige rader også når notatet er gyldig, og feiler hvis notatet hoppes over. `startRound` parser rundene i samme notat (tall og avbrudd bare for gyldige og migrerte runder). `listNotes.reset` er nå `string[]` uten arkiverte notater. Start teller bare nåværende modus. Notatoversikt kjører nullstillingssjekken før lasting.
- Ny D-35 i `.docs/deviations.md`. Setningen om nyere versjon i D-32 er markert som erstattet. Nye tester for slettefeil i `listNotes` (vanlig feil og quota-feil) og for `startRound` med et migreringssteg (retro V2, V3).
- Flere eksisterende tester er endret enn AC 1 sier, fordi den frosne regelen krever det. Detaljene står i specens Implementation Notes. E2e-notater uten studiesett seedes nå med `emptyStudySet`.
- Review: 2 patcher (testtilfelle for nyere gjeldende sett via `currentCacheKey`, avgrenset ordlyd i D-35) og 1 utsatt punkt i `deferred-work.md`. Resten er avvist med begrunnelse i specens Review Triage Log.
- Verifisering etter ombygging: Vitest 892, pytest 221 og Playwright 202 passerte, og `tsc` ga ingen feil.
- Commit beb01d73acbba70c2577a3820b4051e1ec61323a (pushet, PR #55: https://github.com/IBE160-2026/G75-andersen-drage/pull/55). Spec-status: done.
- Lukket i issues.md: «item-17 i egen spec oppå reset.ts».
- PR #55 hadde konflikt i `issues.md` etter merge av #54; løst i merge-commit 8eccfe7. Merget med grønn CI. Etterpå: epic-3-retro-item-17 done i sprint-status.yaml, de to item-17-oppføringene fjernet fra deferred-work.md, epic-3-retro-linja krysset av i issues.md (alle seks tiltak 17–22 done), på branch `chore/retro3-item-17-done`.
- Manuelle sjekker (spec › Verification), kjørt av Tor etter `docker compose up -d --build proxy web`: 1 P (ugyldig progress-rad → `storage.reset` på Notatoversikt, ingen linje på Start, tastatur/320 px uendret), 2 P (`schemaVersion` 2 → skjult, `note.missing`, tilbake ved 1), 3 P (reset i demomodus ikke meldt, live-notatet borte).

### Åpne punkter
- Utsatt til første `schemaVersion`-bump: `startRound`, `recordAnswer` og `reopenStoredNote` skal avvise et notat som hoppes over (deferred-work.md).
