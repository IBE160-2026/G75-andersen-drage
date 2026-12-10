# Rydd mergede brancher

## 2026-12-10 kl. 15:15 — Tor Lysebo Andersen

### Oppgave
Tor ba om å rydde brancher som allerede er merget til `main`, både lokalt og på `origin`. Det skjedde etter Epic 5-retroen og PR #81.

### Plan
- `git fetch --prune`, og deretter `git branch --merged` / `--no-merged` mot `origin/main`.
- Brancher som ikke er merget, sjekkes med `git log` og `git cherry` mot `main`. De slettes ikke.
- Mergede brancher slettes med `git branch -d` lokalt og `git push origin --delete` på `origin`.

### Resultat
- `--prune` fjernet `origin/docs/story-5-4-fresh-clone-run` og `origin/docs/story-5-4-rerun-done`, som allerede var slettet på GitHub.
- Slettet lokalt (10, alle merget): `docs/5-2-checklist-versions`, `docs/agents-e2e-precondition-pitfall`, `docs/epic-5-retro`, `docs/replan-freeze-final-clone`, `fix/retro4-item-23-cross-story-fixes`, `story/5-1-measure-content-quality-on-the-reference-notes`, `story/5-2-keyboard-checklist`, `story/5-3-complete-readme`, `story/5-3-qa-log`, `story/5-3b1-ux-docs`.
- Slettet på `origin`: 63 mergede brancher (alt utenom `main`). De kan gjenopprettes fra PR-sidene på GitHub.
- Beholdt, fordi de ikke er merget (`git cherry` gir andre patch-ID-er):
  - `fix/retro4-v3-shell-focus-race` (lokalt og på `origin`): `b670484` og `8081326`. Samme AGENTS.md-regel ligger i `main` som `746fac7` (PR #69).
  - `origin/story/4-2-importance-level-on-notes`: `f362785`, `cc6d5fc` og `1fd49fc`. Story 4.2-avslutningen ligger i `main` via PR #62 (`32e6010`).
- Etter ryddingen: lokalt `main` og `fix/retro4-v3-shell-focus-race`; på `origin` `main` og de to beholdte branchene.

### Åpne punkter
- Avgjør om `fix/retro4-v3-shell-focus-race` og `story/4-2-importance-level-on-notes` kan slettes. Innholdet deres ser ut til å finnes i `main` under andre commits, men jeg har ikke sammenlignet loggfilene linje for linje.
