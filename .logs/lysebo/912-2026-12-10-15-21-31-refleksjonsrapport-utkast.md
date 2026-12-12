# Refleksjonsrapport-utkast

## 2026-12-10 kl. 15:21 — Tor Lysebo Andersen

### Oppgave
Tor kjørte `bmad-help` for å se hva som var neste steg, og ba deretter om et førsteutkast av refleksjonsrapporten etter malen i `.docs/tilbakemeldinger/reflection-report-template.md`.

### Plan
- `bmad-help`: sjekket `sprint-status.yaml`. Alle epics, retroer og alle 24 tiltak er `done`, så det gjenstår ikke noe påkrevd BMAD-steg. Refleksjonsrapporten er det som gjenstår.
- Hentet fakta fra retroen for epic 1 og epic 5 (og prosesslærdommene fra epic 2–4), `qa-log.md`, `technology-G75.md`, README, faglærers tilbakemeldinger på brief og PRD, SM-6-selvtesten og git-historikken.
- Fylte malen med fakta og satte inn **[TOR: …]**-merknader der det trengs personlige vurderinger.

### Resultat
- Ny fil: `.docs/tilbakemeldinger/refleksjonsrapport.md`, rundt 3 500 ord. Den er ikke committet, fordi mappa `.docs/tilbakemeldinger/` var usporet allerede før økten.
- Kapittel 2–3 og 6 er i hovedsak skrevet ferdig ut fra kildene. Utfordringene som er beskrevet: escapes skrevet om av verktøylaget, gamle Docker-images og innholdskvalitet med SM-1. Kapittel 4.2–4.4, 5 og 7.4 er bare skisser med spørsmål til Tor.
- Tall som er brukt: 587 commits, 88 sesjonslogger, 245 defekter i QA-loggen (1 high, 63 medium), og testene Vitest 1105, pytest 231 og Playwright 228.

### Åpne punkter
- Fyll inn [TOR]-merknadene i refleksjonsrapporten (personlig refleksjon, etikk, vurdering av avhengighet), sett dato, og avgjør hvordan promptene for «alle steg» skal vises (vedlegg eller henvisning til `.logs/`).

## 2026-12-12 — Tor Lysebo Andersen

### Oppgave
Vise to måter å dokumentere «alle steg og prompter» på: en tabell i vedlegget og en henvisning til loggene. Tor valgte å kombinere dem: henvisningen i kapittel 2.4 og en kort tabell i vedlegget.

### Plan
- Sjekket loggene. De gjengir oppgaven med egne ord, ikke promptene ordrett.
- Hentet første brukerprompt fra hvert av de 83 Claude Code-transkriptene på denne PC-en (fra 13.11) med et skript i scratchpad.
- Viste begge variantene i chatten, og la dem inn i rapporten da Tor hadde valgt.

### Resultat
- `refleksjonsrapport.md` kapittel 2.4: [TOR]-merknaden er erstattet med et avsnitt om sesjonslogger og `.memlog.md`, og om at promptene var korte kommandoer mens styringen skjedde i dialogen etterpå. Den gamle påstanden om at promptene sto i loggene, er rettet.
- Kapittel 8: nytt «Vedlegg A: Steg og prompter» med 10 rader, én per fase. Prompter som ikke finnes ordrett, er merket ¹ og gjengitt etter sesjonsloggen.
- Det første forsøket stoppet med EPERM fordi fila var åpen i Word (låsefila `~$fleksjonsrapport.md`). Tor lukket Word, og endringene ble lagt inn.

### Åpne punkter
- Prompter fra før 13.11 (brief, research, PRD, UX) og noen senere økter (story 1.1–1.6, 5.1) finnes ikke ordrett på denne PC-en. Ligger transkriptene på den andre PC-en, kan de hentes derfra.
