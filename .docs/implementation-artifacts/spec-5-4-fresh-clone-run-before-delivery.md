---
title: 'Story 5.4: Fresh-clone run before delivery'
type: 'chore'
created: '2026-12-10'
baseline_commit: '7b576c1275169153d2f4d81f13baccc793c50d45'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 5.4 needs proof that the project runs from the README on a clean machine. Tor ran it on 2026-12-10 on a PC that had never been used for the project, but the result exists only in chat. The run also found one README gap: "Kom i gang" never says where to type `docker compose up`.

**Approach:** Record the run in a QA log next to the M2 rehearsal, fix the README gap, and close the story in sprint status and `issues.md`.

**Run data (Tor, 2026-12-10, `main` at 7b576c1, ZIP download):**
- Environment: another PC with no prior project setup, Windows 11 Enterprise 25H2, Docker Desktop 4.102.0, Docker Compose v5.8.1, Microsoft Edge 158.0.4370.61. No `.env`.
- Run 1: ZIP download 12:12–12:14. Round finished 12:39 (`completedAt` in IndexedDB), so 27 min, with pauses. Not valid for SM-4.
- Tests in run 1: `docker compose run --rm test` green. Vitest 70 files / 1105 passed (19.32 s), pytest 231 passed (10.80 s), Playwright 234 tests (231 s).
- Reset: `docker compose down -v`, `docker system prune -a --volumes -f`, folder and ZIP deleted, Edge InPrivate.
- Run 2, no pauses: start 13:56 (ZIP download), Resultat 14:09, so **13 min** (SM-4: under 15).
- Build-finish time was not recorded.
- README finding F1: step 2 does not say where to run `docker compose up`. It must be a terminal opened in the project folder. After a ZIP download the folder is `G75-andersen-drage-main`, and unzipping can add an outer folder of the same name.

## Boundaries & Constraints

**Always:**
- Record only what was measured. Mark the missing build time as not recorded, and keep run 1 in the log as invalid for SM-4, with the reason.
- README stays Norwegian. Change only steps 1–2 of "Kom i gang". Do not rewrite text that is correct.

**Never:**
- No change to app code, tests, Fixtures, CI or planning documents.
- No `deviations.md` row: SM-4 and SM-5 are met.

**Decision (Tor, 2026-12-10): re-run after the README fix.** After merge, Tor downloads the ZIP of `main` again on the clean PC and follows only the new steps 1–2 up to `✓ Ready`. The log's Re-run section and the 5.4 `done` status are added in a follow-up commit once Tor reports the result. Until then the PR leaves 5.4 `review` in sprint status and the Re-run section says it is pending.

</frozen-after-approval>

## Code Map

- `README.md:32-33` -- "Kom i gang" steps 1–2; the fix goes here. Line 39 already says how to stop and run tests.
- `.docs/qa/fresh-clone-rehearsal-2026-11-28.md` -- format to copy (Environment, Timings, README findings, Re-run, Result). Its last Result box points at this run; tick it with a link.
- `.docs/implementation-artifacts/sprint-status.yaml:86` -- `5-4-fresh-clone-run-before-delivery: backlog` → `done`.
- `.logs/lysebo/issues.md:155` -- open item for the final clean run; tick it, citing Story 5.4.
- CI: latest run on `main` (7b576c1) is success, run 48497038734, 4m49s.
- Carry-forward search: `deferred-work.md` and sprint-status `action_items` have no 5.4 item; `issues.md:155` is the only one.

## Tasks & Acceptance

**Execution:**
- [x] `.docs/qa/fresh-clone-run-2026-12-10.md` -- write the log from the run data: environment, both runs with timings, the reset, test counts, CI run, finding F1 and its fix, re-run per the Open Question decision, and the result against AC 2–4.
- [x] `README.md` -- steps 1–2: say that commands are typed in a terminal (PowerShell on Windows, Terminal on macOS) opened in the project folder, the folder that holds `compose.yaml`. For ZIP: unzip, open `G75-andersen-drage-main`, the one with `compose.yaml`, then right-click › «Åpne i Terminal». Say the terminal must stay open while the app runs.
- [x] `.docs/qa/fresh-clone-rehearsal-2026-11-28.md` -- tick the last Result box and link the new log.
- [ ] `.docs/implementation-artifacts/sprint-status.yaml` -- set 5.4 to `review` in this PR; `done` in the follow-up commit after the re-run.
- [ ] `.logs/lysebo/issues.md:155` -- tick in the follow-up commit, citing Story 5.4 and the new log.

**Acceptance Criteria:**
- Given the new log, when it is read, then it states the date, environment, the clone-to-Resultat time of 13 min, test results with no key, the green CI run on `main`, and finding F1 with its fix (Story 5.4 AC 2–4).
- Given README steps 1–2, when a reader with a ZIP download follows them, then they know which folder to open and where to type `docker compose up`.
- Given every relative link in the new log and the README, when it is resolved from its file, then the target exists.

## Carried items

- `issues.md:155` 2026-11-28 provekjoring-ren-klon: run Story 5.4 on a clean machine by 2026-12-13. Carried: this whole spec; ticked when done.

## Implementation Notes

- Sprint status set to `review` (this PR). `issues.md:155` and `done` wait for the follow-up commit after Tor's re-run, per the frozen decision; the sprint-status task box stays open until then.
- Run 1 Playwright is logged as "234 tests" in a green run, not as a separate pass count, since only the total was reported.
- The test command was run in run 1 only; the log says so and does not claim a run-2 test result.
- Step-03 check of the diff: the first README wording said commands go in a terminal "opened in the project folder" before `git clone` had created it, and gave macOS no way to open one. Step 1 now has one bullet for Git and one for ZIP, with the macOS menu path.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | edge, blind | macOS: "right-click inside the folder › Tjenester › Ny terminal ved mappe" is wrong (the service needs the folder selected and is often off) | medium | Finder offers the service on a selected folder, not on empty space inside it. | patch (non-Windows path: `cd` + drag the folder into the terminal) |
| 2 | edge | No terminal path for Linux or Windows 10 | low | Step 1 named only Windows 11 and macOS. | patch (same "Ellers" line as #1) |
| 3 | edge | English Windows shows "Open in Terminal" | low | Menu label follows display language. | patch |
| 4 | edge | No hint for "no configuration file provided" in the outer folder | low | Step 1 already warns about the outer folder; a fix adds a troubleshooting branch. | reject |
| 5 | edge | Log says prune removes all volumes | low | `--volumes` prunes anonymous volumes; named ones went with `down -v`. | patch |
| 6 | edge, blind | Run 2 time 14:09 has no stated source | low | Tor reported start and end without saying how 14:09 was read. | patch (log says the source was not recorded) |
| 7 | edge, blind | Rehearsal log ticks Story 5.4 "Done" while the re-run is pending | low | Sprint status is `review`. | patch |
| 8 | blind | AC 4 asks for the log in `.logs/`, the log is in `.docs/qa/` | low | Same pattern as the M2 rehearsal; the session log in `.logs/lysebo/` records the run and links the QA log. | patch (session log at the end of the session) |
| 9 | blind | Tests ran in run 1, not in the timed run 2 clone | low | Run 1 was a clean-machine README download of the same commit; only its timing was invalid. | patch (log states this) |
| 10 | blind | Run 2 was a second pass by someone who knew the path | medium | Tor found F1 in run 1 and ran run 2 the same day. | patch (log discloses it) |
| 11 | blind | Spec inconsistencies (Code Map says `done`, "Open Question decision") | low | Fix edits this build's spec. | reject |
| 12 | blind | Re-run has no deadline and CI on `main` moves after merge | low | `main` moves past 7b576c1 on merge. | patch (re-run section: deadline 2026-12-13, record new commit and CI) |
| 13 | blind | Playwright "234 tests" without a pass/skip split | low | Tor reported the total only. | patch (log says so) |
| 14 | blind | Clean-machine setup (Docker fresh install, WSL) not described | low | Not reported. | patch (log says not recorded) |
| 15 | verification-gap | No gaps; docs and data only | false | No executable change. | reject |

## Verification

**Commands:**
- Link check script (scratchpad) over `README.md` and the new log -- expected: every relative target exists.
- `gh run list --branch main --limit 1` -- expected: success.

**Manual checks:**
- README "Kom i gang" steps 1–2 read cleanly in Norwegian, and the ZIP path names the right folder.
