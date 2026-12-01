# Retro3 F7: «Sist øvd» ved hvert svar

## 2026-12-01 kl. 21:00 — lysebo

### Oppgave
Avgjøre retroens åpne spørsmål F7 (skal `lastPractisedAt` skrives ved hvert svar?). Tor valgte anbefalingen: skriv ved hvert svar, slik at en avbrutt runde teller som øvd og «Sist øvd» stemmer med eksamensscoren.

### Plan
- bmad-build, oneshot-løype: [spec-fix-retro3-f7-last-practised-every-answer.md](../../.docs/implementation-artifacts/spec-fix-retro3-f7-last-practised-every-answer.md).
- Branch `fix/retro3-f7-last-practised-every-answer` fra origin/main (PR #56 for item-17-done var fortsatt åpen).

### Resultat
- `web/storage/db.ts` › `recordAnswer`: Note-posten leses og får `lastPractisedAt = answeredAt` ved hvert lagret svar (flashcard og quiz), ikke bare ved svaret som fullfører runden. Gjentatt trykk skriver fortsatt ingenting, og en manglende eller ugyldig Note hoppes fortsatt over.
- Tester i `web/storage/db.test.ts` oppdatert. Ny D-36 i `.docs/deviations.md` (avvik fra Story 3.1 AC).
- Verifisering etter ombygging: Vitest 892, pytest 221 og Playwright 202 passerte, og `tsc` ga ingen feil.
- Review (Blind Hunter): ingen patcher; alle funn vurdert i specens Review Triage Log.
- Commit c2b91a8 (lokal, ikke pushet).
- Lukket i issues.md: retroens åpne spørsmål (F7, tiltak 1+4, nyere schemaVersion) er alle avgjort.

### Åpne punkter
- epics.md Story 3.1 AC og arkitektur-spine AD-21 › Answering skal oppdateres etter D-36, samlet med de andre avvikene (Story 5.3).

## 2026-12-01 kl. 21:14 — 

### Oppgave
Merge PR #57 (retro3-f7).

### Plan
- Sjekke CI og om PR-en kan merges, merge med merge-commit som de forrige PR-ene, oppdatere lokal main.

### Resultat
- CI (`test`) grønn, mergeStateStatus CLEAN. PR #57 merget i 417c3af kl. 21:13; lokal `main` fast-forwardet.
- Rettelse til forrige seksjon: commit c2b91a8 var pushet og PR #57 åpnet (ikke «lokal, ikke pushet»).

### Åpne punkter
Ingen.
