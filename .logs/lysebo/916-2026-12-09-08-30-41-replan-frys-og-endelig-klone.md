# Replan: frys og endelig klone

## 2026-12-09 kl. 08:30 — Tor Lysebo Andersen

### Oppgave
Tor ville vite om datoene for feature freeze og endelig klonekjøring var satt av ham, og om de kan endres. Svar: ja, begge er interne buffere fra planleggingen. Bare innleveringsfristen 15.12 er ekstern. Tor flyttet freeze fra 9.12 til 11.12 og endelig klone fra 12.12 til 13.12.

I samme økt: tillatelsesforespørslene for vanlige git- og gh-kommandoer ble fjernet.

### Plan
- Gjøre som da cutoff ble flyttet 2026-11-21: ny oppføring i endringsloggen i PRD-en, ny D-rad i `deviations.md`, og datoene endret i alle dokumenter som gjelder fremover.
- Historiske filer (`.memlog.md` i PRD-mappa og `epic-3-context.md`) beholder de gamle datoene.
- Egen branch og PR.

### Resultat
- Branch `docs/replan-freeze-final-clone`, commit 643a571, PR #78 (https://github.com/IBE160-2026/G75-andersen-drage/pull/78).
  - `.docs/deviations.md`: ny rad D-45.
  - PRD: DR-9 er nå «No later than 13 December 2026», og endringsloggen har en oppføring datert 2026-12-09.
  - `epics.md`: DR-9-sammendraget, målet for Epic 5 (begge stedene), milepælen Feature freeze 2026-12-11 (Epic 5 går 11.–12.12, endelig klone senest 13.12) og loggkriteriet i Story 5.4.
  - `epic-5-context.md` og `.docs/qa/fresh-clone-rehearsal-2026-11-28.md` følger med.
- `.claude/settings.local.json` (ikke i git): git status/log/diff/show/branch/fetch/pull/remote/ls-remote/rev-parse/push origin og gh auth status / repo view / pr view, list, checks / run list, view er tillatt i PowerShell og Bash. Force push (`--force`, `-f`) er nektet. Verifisert med `git fetch origin` og `git pull`, som gikk uten forespørsel.
- Nytt minne om enkle kommandoer: git én og én i PowerShell, uten cd, && eller pipe.
- Åpent punkt fra [provekjoring-ren-klon](951-2026-11-28-09-01-13-provekjoring-ren-klon.md) i issues.md har fått ny frist (13.12).

### Åpne punkter
- PR #78: review, grønn CI og merge.
- Usporet `.claude/settings.json` (bare `Skill(update-config)`): avgjør om den skal committes eller flyttes til `settings.local.json`.
- Story 5.4: endelig klonekjøring på ren maskin senest 13.12 (står allerede i issues.md fra 2026-11-28, med ny frist).

## 2026-12-10 kl. 08:15 — Tor Lysebo Andersen

### Oppgave
Tor ba om push av loggcommiten og merge av PR #78.

### Plan
- Pushe cf4faf0 til PR-branchen, sjekke CI og merge.

### Resultat
- cf4faf0 pushet til `docs/replan-freeze-final-clone`. CI-jobben `test` var grønn (4m22s).
- PR #78 var allerede merget av Tor (2026-12-10 07:12 UTC, merge-commit 843429f), så det ble ingen ny merge herfra.
- Lokal `main` er spolt frem til 843429f. Punktet om PR #78 er lukket i issues.md.

- Loggcommit 3d47d58 pushet til `main` (Tor ba om det).
- `.claude/settings.json` ble avklart: fila hadde bare personlige godkjenninger (`Skill(update-config)` og to engangsregler for den mergede branchen). `Skill(update-config)` er flyttet til `.claude/settings.local.json`, og `settings.json` er slettet. Arbeidskopien er ren.

### Åpne punkter
- Story 5.4: endelig klonekjøring senest 13.12 (`/bmad-build 5.4`).
