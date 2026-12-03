# Story 5.2 – tastatursjekkliste

## 2026-12-03 kl. 12:58 — lysebo

### Oppgave
«start story 5.2»: manuell tastatur- og tilgjengelighetssjekk av UJ-1 (NFR-6, NFR-7, UX-DR35) via bmad-build.

### Plan
- Epic 5-konteksten bygget på nytt (planleggingsdokumentene var endret i 5.3b); innholdet om 5.2 holdt fortsatt.
- Spec: [spec-5-2-manual-keyboard-and-accessibility-check.md](../../.docs/implementation-artifacts/spec-5-2-manual-keyboard-and-accessibility-check.md). Tors beslutninger: UJ-1 + kort seksjon «Other flows» (tastatur + 320 px); redusert matrise (Chromium: desktop, 320 px, 200 % zoom, forced colors; Firefox: desktop, 200 % zoom), ført som D-44.
- Sjekklisten skrevet med forventet fokus sjekket mot koden; review med tre lag (blind, edge case, verification gap).

### Resultat
- Ny [.docs/qa/keyboard-checklist.md](../../.docs/qa/keyboard-checklist.md): oppsett, 6 kolonner, UJ-1 seksjon 1–8, ikke-farge-signaler, NVDA-pass, «Other flows», Findings og alvorlighetsskala.
- D-44 i `.docs/deviations.md` (reconciled); README › Dokumentasjon lenker sjekklisten, med «Kjørt: (dato)» som plassholder.
- Review: 13 funn rettet (bl.a. første Tab fra `h1` går til skiplenken på alle skjermer, private vinduer deler økt, README overdrev matrisen), 3 avvist, ingen utsatt. Triagelogg i specen.
- Commit d9dccb5 på branch `story/5-2-keyboard-checklist` (ikke pushet). Spec `done`, sprint-status `review`.
- NVDA er ikke installert på maskinen (Firefox er det).

### Åpne punkter
- Tor kjører tastatursjekklisten (installer NVDA portable først), fører P/F, versjoner og commit i headeren.
- Hver F: fiks-PR (`fix/5-2-<slug>`) eller GitHub-issue lenket fra Findings, og føring i `.docs/qa-log.md`; alvorlige F blokkerer levering.
- Etter kjøringen: bytt «Kjørt: (dato)» i README med kjøredatoen, og sett Story 5.2 til `done` i sprint-status.

## 2026-12-03 kl. 14:58 — lysebo

### Oppgave
Kjøre tastatursjekklisten sammen med Claude, rad for rad.

### Plan
- Docker Desktop startet og appen bygget på nytt fra branchen (`docker compose up -d --build proxy web`).
- Kolonnene i rekkefølge: C, C320, CZ, CF, F, FZ; seksjon 9 i C og CF; seksjon 11 i C og C320; NVDA-passet til slutt.

### Resultat
- Manuelle sjekker, alle P (ingen F): C (seksjon 1–9 og 11), C320 (seksjon 1–8 og 11), CZ (1–8), CF (1–9), F (1–8), FZ (1–8), NVDA (10.1–10.5). Rader som ikke gjelder bredden er «—». Detaljene per celle står i [.docs/qa/keyboard-checklist.md](../../.docs/qa/keyboard-checklist.md).
- Observasjon O1 (omsortering med bare ett notat) sjekket og lukket i C320.
- Underveis rettet i sjekklisten: temaknappen er bare et ikon på desktop (rad 2.3, 11.10); offline via DevTools › ⋮ › More tools › Network conditions, siden Ctrl+Shift+P på siden åpner utskrift.
- README: «Kjørt 2026-12-03 av Tor, uten feil.» Story 5.2 `done` i sprint-status. Commits ed5b060, 3b32751, abec439, 91802b0, 2ba9b2f, 8924eae, 196a0dc (ikke pushet).
- Lukket i issues.md: README-lenken fra story-5-3-readme og kjøringen fra forrige økt.

### Åpne punkter
- Fyll inn Chrome-, Firefox- og NVDA-versjon, kontrasttema for CF, Windows-versjon og skjermoppløsning i headeren på sjekklisten.
- Push branchen `story/5-2-keyboard-checklist` og lag PR (DR-7).


## 2026-12-03 kl. 15:13 — lysebo

### Oppgave
Fylle inn versjonsfeltene i headeren på tastatursjekklisten (åpent punkt fra økten over).

### Plan
- Lese Windows-versjon, skjermer, nettleserversjoner og NVDA-installer fra maskinen.
- Spørre Tor om det som ikke kan leses: hvilken Chromium, hvilken skjerm, kontrasttema og nettleser for NVDA.

### Resultat
- Headeren i [.docs/qa/keyboard-checklist.md](../../.docs/qa/keyboard-checklist.md) har nå Google Chrome 158.0.8127.89, Firefox 161.0, NVDA 2026.3.2 (i Chrome), Windows 11 Enterprise 25H2 (build 26200.9974), kontrasttema Night sky og skjermoppløsning 2560 × 1440.
- Versjonene er lest av 2026-12-03, samme dag som kjøringen. NVDA-versjonen er tatt fra installeren `nvda_2026.3.2.exe` og bekreftet av Tor.
- Endringen i sjekklisten er gjort på `main` og ikke committet.
- Lukket i issues.md: versjonsfeltene i headeren.

### Åpne punkter
Ingen.
