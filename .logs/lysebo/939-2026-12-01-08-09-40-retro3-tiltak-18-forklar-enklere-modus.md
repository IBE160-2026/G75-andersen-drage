# Retro3 tiltak 18: Forklar enklere tar modus fra Noten

## 2026-12-01 kl. 08:09 — lysebo

### Oppgave
Fikse epic-3-retro F2 (`epic-3-retro-item-18`) med `/bmad-build`: «Forklar enklere» valgte live eller demo ut fra den globale Demo Mode-innstillingen, ikke fra Noten, og single-flight-nøkkelen manglet Note Hash. Grenen skulle lages fra main.

### Plan
- Gren `fix/retro3-item-18-simpler-mode` fra main. Bmad-build, oneshot-rute (ingen intent-gap, ingenting irreversibelt).
- Spec: [spec-fix-retro3-item-18-simpler-mode-from-note.md](../../.docs/implementation-artifacts/spec-fix-retro3-item-18-simpler-mode-from-note.md)
- `requestSimpler` tar Note-nøkkelen. Modusen kommer fra `isDemoKey`, og flight-nøkkelen er `mode:noteHash:itemId`. Round spør `simplerNeedsStatus(noteKey)` om den må vente på status.
- Review: Blind Hunter-subagent, så klassifisering.

### Resultat
- Endret `web/api/simpler.ts`, `web/components/Round/Round.tsx` og testene `simpler.test.ts` og `RoundScreen.test.tsx`. Commit `5b7d1b8fc62f9a282d0030d73375f323be304f83`, pushet i PR #49.
- Review: 10 funn. Fem er rettet: Round-testen spionerer nå på `simplerNeedsStatus`, to kommentarer er rettet, og to testhull er tettet. To er avvist som lave, ett var feil (`false`). To er utsatt og ført i `deferred-work.md`: Study Set-flyten kan ha samme avvik mellom Note og innstilling (maybe-false), og ordlyden i AD-20 og spec 3.6.
- Verifisert etter ny bygging (`docker compose --profile test build` + `run --rm test`): Vitest 859, pytest 221 og e2e 198, alt grønt. `tsc --noEmit` er rent.
- `sprint-status.yaml` er ikke endret. Item-18 står fortsatt som `open` og lukkes etter merge og manuelle sjekker, slik item-19 ble lukket.
- PR #49 er opprettet. `web` er bygget på nytt fra grenen (`docker compose up -d --build proxy web`) før de manuelle sjekkene.
- Manuelle sjekker (Tor, 2026-12-01):
  - P: demo-Note med Demo Mode av gir demo-forespørsel og Fixture-forklaring.
  - P: live Note med Demo Mode på gir live-forespørsel etter `/api/status`.
  - P: tastatur. Fokusringen er synlig, og fokuset blir på knappen etter resultatet.
- PR #49 er merget (`e4b0302fd3b86ac6f636e5ceb41a9d8fee119840`, CI grønn), og `epic-3-retro-item-18` er satt til `done` i `sprint-status.yaml` (gren `docs/retro3-item-18-done`).
- Det utsatte punktet om Study Set-flyten er lukket som by design. Regenerering på Notatoversikt (`Generating.tsx:122-124`) tar modus fra innstillingen med vilje. Svaret lagres under den andre nøkkelen, og `page.tsx` sender videre dit. Ingen data går tapt, og et live-kall krever samtykke og nøkkel. Fjernet fra `deferred-work.md`.

### Åpne punkter
Ingen.

## 2026-12-01 kl. 11:18 — lysebo

### Oppgave
Løse merge-konflikten i PR #50 (`docs/retro3-item-18-done`) som hindret at `epic-3-retro-item-18` ble satt til `done` på `main`.

### Plan
- Flette `origin/main` inn i PR-grenen og løse konflikten for hånd.

### Resultat
- Konflikten lå i `.logs/lysebo/issues.md`, ikke i `sprint-status.yaml`. Både PR #51 (tiltak 21) og denne grenen hadde lagt til linjer på samme sted.
- Løsning: beholdt de to lukkede `[x]`-linjene for tiltak 18 fra PR-grenen, og la til den åpne linjen for tiltak 21 (rutesidelasting er utsatt til Story 4.3) fra `main`.
- Merge-commit `73aa5f4` er pushet. PR #50 er nå `MERGEABLE`, og CI kjører på nytt.
- `sprint-status.yaml` på grenen: item-18 og item-21 er `done`, item-17 og item-20 er fortsatt `open` (før Story 4.5).

### Åpne punkter
Ingen.
