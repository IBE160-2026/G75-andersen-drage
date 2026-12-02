# Retro4 tiltak 23: kryss-story-fikser (F1–F4, V2)

## 2026-12-02 kl. 20:17 — lysebo

### Oppgave
Ta fix-PR-en fra epic-4-retroen: tiltak 1, `epic-4-retro-item-23`, med F1 (import mot Arkiv), F2 (importen sjekker Roundenes egne kopier og `roundId`), F3 (en Round slettet i en annen fane), F4 (kappløp mellom viktighet og arkiv på samme rad) og V2 (tester med verdier som ikke er standard).

### Plan
- `bmad-build` med spec [spec-fix-retro4-item-23-cross-story-fixes.md](../../.docs/implementation-artifacts/spec-fix-retro4-item-23-cross-story-fixes.md), på branch `fix/retro4-item-23-cross-story-fixes`.
- Tor bestemte F2 for Rounds fra et tidligere sett, først A: Quote Check. Specen ble beholdt samlet selv om den er over grensen på 1600 tokens. Subagenter ble godkjent for implementering og review.
- Implementering ved subagent, deretter review med tre linser (Blind Hunter, Edge Case Hunter, Verification Gap).
- Review-runde 1 fant et hull i intensjonen. Etter en regenerering med samme cache-nøkkel avviste F2-regelen appens egen eksport. Koden ble lagt i stash, og Tor valgte en regel etter status (A): aktive Rounds sjekkes strengt mot settet, andre Rounds regnes som historikk og får Quote Check. Så ble det implementert på nytt, med rettelsene fra runde 1.
- Review-runde 2 ga 6 rettelser, ingen ny loopback.

### Resultat
- Commit `78d8a66` på `fix/retro4-item-23-cross-story-fixes`. Pushet og PR #67 opprettet: https://github.com/IBE160-2026/G75-andersen-drage/pull/67
- F1: `importNote` skriver `archived: false`. Eksportvelgeren viser først ikke-arkiverte notater, deretter arkiverte (D-41, som endrer D-37).
- F2: `roundsMatch` i `web/core/exportFile.ts` sjekker hver Round etter status. `importNote` avviser en `roundId` som tilhører et annet notat, men overskriver en korrupt rad uten `noteHash`.
- F3: ny `readRoundStatus`. Er Rounden borte, går `leftElsewhere` til Notatoversikt.
- F4: `rowBusy` gir én vakt per rad. Det kunngjøres ingenting når raden er borte, og 'Angre' bruker den lagrede posten. Nivåskrivinger på ulike rader kan nå kjøre samtidig (står i D-41).
- V2: rundtur- og arkiv/gjenopprett-testene bruker nivå 1 og 3, `lastPractisedAt` som ikke er null, og en aktiv panikkrunde. Nye tester dekker eksport etter regenerering med samme nøkkel og en ekte aktiv Round med kopi.
- Full Docker-suite (bygget på nytt): Vitest 1104, pytest 221 og Playwright 228 bestått, 6 hoppet over (flagg av), rc 0. Ingen nye `waitForTimeout`.
- Review Triage Log for begge rundene står i specen.

### Åpne punkter
- Manuelle sjekker i spec › Verification (4 stk): Lagring ved 1280 px og 320 px, to faner med 'Slett for godt' midt i en Round, og 'Angre' etter nivåendring med tastatur. De må kjøres og logges P/F før `epic-4-retro-item-23` settes til done i `sprint-status.yaml` og fix-PR-linja i `issues.md` lukkes.
- `shell.spec.ts:61` (V3) feilet i 2 av 3 fulle kjøringer under denne fiksen. Det er lagt til på den eksisterende linja i `issues.md`.
