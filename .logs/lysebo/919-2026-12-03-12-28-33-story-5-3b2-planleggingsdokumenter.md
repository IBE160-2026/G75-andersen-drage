# Story 5.3b-2: PRD, spine og epics stemmer med appen

## 2026-12-03 kl. 12:28 — Tor Lysebo Andersen

### Oppgave
Starte 5.3b-2 når PR #73 (5.3b-1) var merget. PRD-en, arkitektur-spine og `epics.md` skal beskrive appen slik den er levert, ut fra avvikene i `.docs/deviations.md`. I tillegg skal «Should-feature cuts» fylles, AD-20-notatet legges inn og README få en linje om at dokumentene stemmer med appen.

### Plan
- `bmad-build` på grenen `story/5-3b2-planning-docs` fra main (`ce6b1b4`).
- Spec: [spec-5-3b2-reconcile-planning-docs.md](../../.docs/implementation-artifacts/spec-5-3b2-reconcile-planning-docs.md). Tor ba om en strammere spec (fra ca. 2000 til ca. 1250 tokens) og godkjente den.
- Spine og epics: teksten skrives om med `(D-n)` ved hver endring. PRD: daterte notater og en oppføring i §12.
- Review med tre subagenter (Tor valgte det): Blind Hunter, Edge Case Hunter og Verification Gap.

### Resultat
- **Avvikene:** alle 26 radene som sto som `done` (D-6 til D-43) er nå `reconciled`, og ingen rad i `deviations.md` står igjen som `done`. Suffikset «UX part reconciled» og forklaringen av det er fjernet.
- **Spine:** AD-3, 6, 9, 10, 12, 13, 14, 16, 20 og 21 er oppdatert, sammen med Stack-raden for modell og Deferred-raden.
- **PRD:** notater i FR-4, FR-6, FR-7, FR-20, FR-22, DR-2, SM-1 og Åpent spørsmål 1, og en oppføring i §12.
- **epics.md:** AD-sammendraget, DR-2 og UX-DR19, og story 1.1, 2.2, 2.4, 2.5, 3.1, 3.3, 3.4, 3.5, 3.7, 4.5 og 4.6.
- **«Should-feature cuts»:** ingenting er kuttet, og alle seks flaggene står på og beholdes. Seks flagg-av-tester («flag off: …») hoppes over i CI.
- **README:** Dokumentasjon › Planlegging sier nå at dokumentene stemmer med appen. Setningen om at `deviations.md` gjelder ved avvik står fortsatt.
- **Review:** 18 funn. 14 er rettet, 4 avvist og ingen utsatt. Verification Gap fant ingen hull, siden endringen bare gjelder dokumentasjon. Detaljene står i specens Review Triage Log.
- **Lukket:** fem `issues.md`-punkter (story-4-6, retro3-f7, story-4-5, epic-4 retro V1 og story-5-3-readme 5.3b) og tre oppføringer i `deferred-work.md`. Delen av item-18 som gjaldt `spec-3-6` er droppet bevisst, fordi ferdige specer er historikk.
- **Sprint-status:** story 5-3 står som `review`.
- **Commit:** `f9b3894`, ikke pushet.

### Åpne punkter
- Ingen. Den manuelle sjekken er gjort (se under).

### Manuell sjekk (etter merge av PR #74, `4423214`)
- `deviations.md` D-18, D-20, D-22 og D-23: **P**
- Spine AD-21 (`rounds`-raden, Starting a Round, Answering, Showing a Round): **P**
- `epics.md` Story 2.2 (siste Flashcard): **P**
- `epics.md` Story 2.4 (`h1` «Resultat» med poengsummen i eget avsnitt, runden er `complete` ved siste svar): **P**

De fire «les gjennom D-n»-punktene i `issues.md` er lukket.
