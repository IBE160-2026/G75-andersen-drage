# Fiks: race i e2e-testen for gjenoppretting fra Arkiv

## 2026-12-02 kl. 15:10 — Andersen

### Oppgave
CI feilet på docs-PR #64 i `archive.spec.ts:188` («archive → 'Vis arkiv' → restore»). Oppgaven var å kjøre CI på nytt og lage en fix-PR.

### Plan
- Kjøre de feilede jobbene på nytt med `gh run rerun 46897405422 --failed`.
- Årsak: testen satte fokus på «Vis arkiv» før toasten for B hadde erstattet toasten for A. Da falt fokuset til `body`, og Enter gjorde ingenting.
- Fiks: vent på «A er arkivert.» og «B er arkivert.» før testen går videre, slik de andre arkivtestene gjør.

### Resultat
- Ny CI-kjøring for #64: grønn.
- Gren `fix/archive-e2e-toast-race` er pushet, og PR #65 er opprettet: https://github.com/IBE160-2026/G75-andersen-drage/pull/65. Bare `e2e/archive.spec.ts` er endret.
- Docker: `archive.spec.ts --repeat-each=5` ga 40 bestått og 5 hoppet over. I to fulle kjøringer besto arkivtesten begge gangene. Hver av de fulle kjøringene hadde 1 feil, i den kjente ustabile `shell.spec.ts:61`.

### Åpne punkter
- Ta med ustabile e2e-tester i retroen for epic 4: `shell.spec.ts:61` og denne arkiv-racen har samme mønster, at testen går videre før UI-et er klart.
