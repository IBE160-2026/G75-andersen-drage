# Fresh-clone run (Story 5.4)

The Story 5.4 run on a clean machine (`epics.md` › Story 5.4, AC 2–4): download `main`, follow only the README, finish a Demo Mode Round within 15 minutes, run the test command with no key, check CI. Due by 2026-12-13 (DR-9, D-45). The M2 rehearsal on the development PC is in [fresh-clone-rehearsal-2026-11-28.md](fresh-clone-rehearsal-2026-11-28.md).

**Run by:** Tor · **Date:** 2026-12-10 · **Commit:** `main`, 7b576c1 (ZIP download)

## Environment

- **Clean machine:** another PC, never used for the project before. Whether Docker Desktop (and WSL) was installed fresh for this run was not recorded; the reset before run 2 removed all images, so run 2 pulled every base image.
- Windows 11 Enterprise 25H2, Docker Desktop 4.102.0, Docker Compose v5.8.1 (README asks for v5.5 or newer), Microsoft Edge 158.0.4370.61.
- No `.env`, so no OpenRouter key.

## Run 1 (not valid for SM-4)

| Step | Clock | Took |
|---|---|---|
| ZIP download (**Code › Download ZIP**) | 12:12 → 12:14 | about 2 min |
| Build finished (`✓ Ready`) | not recorded | not recorded |
| Demo Mode Round finished (`completedAt` in IndexedDB) | 12:39 | — |
| **Download → Resultat** | 12:12 → 12:39 | 27 min, with pauses |

Run 1 had pauses along the way, so its 27 min does not measure the README path. It is kept here for the record and is **not used for SM-4**. Run 1 was still a README run on the clean machine, and finding F1 was found in it.

**Test command in run 1:** `docker compose run --rm test`, no key, no `.env`: green (SM-5).

| Suite | Result | Time |
|---|---|---|
| Vitest | 70 files, 1105 passed | 19.32 s |
| pytest | 231 passed | 10.80 s |
| Playwright | 234 tests in total (pass/skip split not reported; the run was green) | 231 s |

## Reset between runs

- `docker compose down -v`
- `docker system prune -a --volumes -f` (removes all images, build cache and anonymous volumes; the project's named volumes went with `down -v`), so run 2 pulls and builds from scratch
- The unzipped folder and the ZIP file deleted.
- Edge in an InPrivate window, so no IndexedDB or consent from run 1.

## Run 2 (SM-4)

| Step | Clock | Took |
|---|---|---|
| Start: ZIP download | 13:56 | — |
| Build finished (`✓ Ready`) | not recorded | not recorded |
| Demo Mode Round → Resultat | 14:09 | — |
| **Download → Resultat** | 13:56 → 14:09 | **13 min** (SM-4: under 15 min) |

Run 2 had no pauses. Both times were reported by Tor; whether 14:09 was read from the clock or from `completedAt` was not recorded. Run 2 was Tor's second pass that day, so Tor already knew the path and finding F1 from run 1; a first-time reader may need longer than 13 min.

The test command was not run again after the reset. The result from run 1 stands: a clean-machine download of the same commit, following the same README.

## CI

Latest CI run on `main` (7b576c1): success, run 48497038734, 4 min 49 s.

## README findings

| # | Finding | Severity | Action |
|---|---|---|---|
| F1 | "Kom i gang" step 2 does not say where to run `docker compose up`. It must be a terminal opened in the project folder, the one that holds `compose.yaml`. After a ZIP download that folder is `G75-andersen-drage-main`, and unzipping can add an outer folder with the same name | Medium | Fixed in Story 5.4: step 1 now says to open a terminal (PowerShell on Windows, Terminal on macOS) in the folder with `compose.yaml`, with one bullet for Git and one for ZIP; for ZIP, open `G75-andersen-drage-main` with `compose.yaml` and right-click › «Åpne i Terminal» on Windows 11, otherwise `cd` plus dragging the folder into a terminal; step 2 says to run `docker compose up` in that terminal and that it must stay open while the app runs ([README › Kom i gang](../../README.md#kom-i-gang)) |

## Re-run after the fix

Decision (Tor, 2026-12-10): after the README fix is merged, Tor downloads the ZIP of `main` again on the clean PC and follows only the new steps 1–2 up to `✓ Ready`.

- **Commit:** `main`, b28017f (merge of PR #79, which holds the README fix).
- **Run (Tor, 2026-12-10):** ZIP download started 14:36, and the app was open in the browser at 14:41, so 5 min. The images from run 2 were still cached.
- **Result:** Tor found the new steps 1–2 easy to follow, so there are no new findings.
- **CI on `main` (b28017f):** success, run 48557368076, 4 min 47 s.

## Result

- [x] Demo Mode Round finished within 15 minutes from download, on a clean machine (run 2: 13 min; SM-4, AC 2)
- [x] Test command green with no API key and no `.env` (Vitest 1105, pytest 231, Playwright 234; SM-5, AC 3)
- [x] Latest CI on `main` green (run 48497038734; AC 3)
- [x] README finding F1 fixed (AC 4)
- [x] Affected steps 1–2 re-run after the fix (b28017f, 5 min, no new findings; AC 4)
