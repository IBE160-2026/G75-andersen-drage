# Story 5.4: endelig klonekjøring

## 2026-12-10 kl. 14:20 — Tor Lysebo Andersen

### Oppgave
Tor ba om en oppskrift for Story 5.4, kjørte den på en annen PC som aldri hadde vært brukt til prosjektet, og ba om at resultatet ble lagt inn der det hører hjemme. Denne loggen er også `.logs/`-loggen som AC 4 i Story 5.4 krever. Detaljene står i QA-loggen.

### Plan
- Oppskrift: Docker Desktop på en ren PC, README «Kom i gang» ord for ord, tidtaking fra nedlasting til *Resultat*, testkommandoen og CI-sjekk.
- Kjøring 1 hadde pauser (27 min). Tor nullstilte derfor Docker (`compose down -v`, `system prune -a --volumes -f`) og kjørte på nytt uten pauser.
- `bmad-build 5.4`: spec [spec-5-4-fresh-clone-run-before-delivery.md](../../.docs/implementation-artifacts/spec-5-4-fresh-clone-run-before-delivery.md). Beslutning (Tor): steg 1–2 kjøres på nytt etter merge (alternativ A).

### Resultat
- QA-logg: [fresh-clone-run-2026-12-10.md](../../.docs/qa/fresh-clone-run-2026-12-10.md).
  - Kjøring 2: nedlasting 13:56 → *Resultat* 14:09, altså **13 min** (SM-4, under 15).
  - Testene ble kjørt i kjøring 1, uten nøkkel, og var grønne: Vitest 1105, pytest 231, Playwright 234 totalt (SM-5).
  - CI på `main` (7b576c1): grønn, run 48497038734.
- Miljø: Windows 11 Enterprise 25H2, Docker Desktop 4.102.0, Compose v5.8.1, Edge 158.
- README-funn F1: steg 2 sa ikke hvor `docker compose up` skal skrives. Steg 1–2 i «Kom i gang» er skrevet om, med ett punkt for Git og ett for ZIP (mappa `G75-andersen-drage-main`, «Åpne i Terminal», eller `cd` + dra mappa inn for andre systemer). Steg 2 sier nå at terminalen må stå åpen.
- Review med tre lag: 15 funn. 12 ble rettet (blant annet macOS-veien, kilde for tidspunktet 14:09, og at kjøring 2 var Tors andre gjennomgang), og 3 ble avvist. Alle står i Review Triage Log i specen.
- Sprint-status: 5.4 er satt til `review`. Prøvekjøringsloggen fra 28.11 lenker til den nye loggen.
- Commit 4ed72f4 på branch `docs/story-5-4-fresh-clone-run`, pushet. PR #79 (https://github.com/IBE160-2026/G75-andersen-drage/pull/79): CI grønn (4m18s), merget av Claude på Tors beskjed, `main` er nå b28017f.

- Ny kjøring etter merge: Tor lastet ned ZIP av `main` (b28017f) på den rene PC-en kl. 14:36 og hadde nettsiden åpen 14:41. De nye stegene 1–2 var lette å følge. CI på b28017f: grønn, run 48557368076.
- Oppfølging på branch `docs/story-5-4-rerun-done`: seksjonen Re-run i QA-loggen er fylt ut, 5.4 er `done` i sprint-status, og begge punktene for 5.4 i issues.md er krysset av.

### Åpne punkter
Ingen.
