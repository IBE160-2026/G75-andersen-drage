---
title: 'Story 5.3: Complete the README (part a of 5.3)'
type: 'chore'
created: '2026-12-03'
baseline_commit: '90c3d9935651ecf0a61ba232d1ff5fec9376cf8a'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The README does not yet meet DR-1 / Story 5.3 AC 1. It has no screenshot, no "what and for whom", no documentation links and no single limitations section. It describes none of the Epic 4 features. It also has two stale facts: it says `PROMPT_VERSION` is "nå `2`" (it is `4`) and that all Should flags are `false` (all six are `true`). The fresh-clone rehearsal at M2 (2026-12-04) runs from this README.

**Approach:** Edit `README.md` in place, in Norwegian like the rest of it. Add a reproducible screenshot made by a Playwright script in the test image. Check the repository root and `.gitignore` against DR-6.

## Boundaries & Constraints

**Always:**
- Decision (Tor, 2026-12-03): Story 5.3 is split. This spec covers the README and the root check only. The planning-document reconciliation (5.3b) and `.docs/qa-log.md` are separate specs (`deferred-work.md`). Each of those adds its own README link when it lands.
- Decision (Tor, 2026-12-03): the screenshot comes from a Playwright script run in the `test` image against the keyless test stack (Demo Mode, Fixtures). It is not a test and is not picked up by `scripts/test.sh`.
- Decision (Tor, 2026-12-03): the six Should flags stay. The README states they are all `true`, that nothing was cut, and that the entry point of a flag set to `false` is hidden.
- Every README claim must match the code at `main`. Check each Epic 4 feature against its spec and the source before writing about it.
- Keep the existing sections and their order. Add new sections and fix stale facts. Do not rewrite text that is correct.

**Never:**
- No change to app code, tests, Fixtures or the planning documents.
- No link to files that do not exist yet: `.docs/qa-log.md` and `.docs/qa/keyboard-checklist.md` (Story 5.2).
- No mockup PNGs in the README. They show old Microcopy (`issues.md` 2026-11-25).

</frozen-after-approval>

## Code Map

- `README.md` -- line 3-11 intro and Medlemmer (team status already correct); line 15 prerequisites; line 62-73 Mappeoversikt (add `.logs/`, `.docs/quality/`, `.docs/qa/`, `.github/`); line 75-91 App-skallet (no Epic 4; line 91 says flags `false`); line 118 `PROMPT_VERSION` "nå `2`".
- `web/features.ts` -- all six flags `true`.
- `proxy/app/config.py:10` -- `PROMPT_VERSION = "4"`.
- `.docs/implementation-artifacts/spec-4-1-…` to `spec-4-6-…` -- source for the Epic 4 README bullets (shortcuts, importance, Arkiv, Kveldsmodus, export/import, "Eksamen om en time").
- `.docs/planning-artifacts/prds/prd-G75-andersen-drage-2026-11-05/prd.md` §1 -- source for "what and for whom".
- `e2e/demo.spec.ts:56-80` -- the examiner path (decline → Demovelger → Scrum sample → Notatoversikt → reference jump). Reuse these steps for the screenshot.
- `e2e/playwright.config.ts` -- `testMatch: "**/*.spec.ts"`, so a `*.shot.ts` file under its own config is never part of the test run.
- `compose.yaml:77-89` -- `test` service (image `e2e/Dockerfile`, WORKDIR `/repo`, `BASE_URL=http://web-test:3000`).
- Root as tracked: `.claude .dockerignore .docs .env.example .gitattributes .github .gitignore .logs AGENTS.md CLAUDE.md README.md _bmad compose.yaml e2e proxy reference-notes scripts web`. `.gitignore` already covers `node_modules/`, `.next/`, `build/`, `dist/` and `.env`.

## Tasks & Acceptance

**Execution:**
- [x] `e2e/screenshot.config.ts`, `e2e/screenshots/readme.shot.ts` -- run the examiner path at 1280×800 in the light theme, then save `/repo/e2e/out/notatoversikt.png` after the reference jump. Wait on locators only, never `waitForTimeout` (AGENTS.md).
- [x] `.docs/screenshots/notatoversikt.png` -- generate it with the README command and commit it.
- [x] `README.md` -- make these changes:
  - Add an intro: what the app does and who it is for, from PRD §1.
  - Add the screenshot.
  - Add a "Funksjoner i v1" bullet per Epic 4 feature.
  - Fix line 91 (flags) and line 118 (`PROMPT_VERSION` `4`).
  - Add a "Begrensninger" section: OMML lost, Word header/footer dropped, footnotes last, no OCR, last write wins across tabs, deleting browser storage deletes progress, no sync between browsers.
  - Add "Videre arbeid": the user chooses the number of flashcards (from SM-6).
  - Add a "Dokumentasjon" section linking the PRD, EXPERIENCE.md, DESIGN.md, the architecture spine, `epics.md`, `.docs/deviations.md`, the specs, `.logs/`, `.docs/qa/`, the quality rubric and report, and the tests (`web/**/*.test.ts`, `proxy/tests/`, `e2e/`).
  - Add the screenshot command.
  - Extend Mappeoversikt.
- [x] Repository root -- check `git ls-files` at the root against DR-6 and record the result in Implementation Notes. Change nothing unless there is a stray file.

**Acceptance Criteria:**
- Given the README, when it is checked against DR-1, then every item in Story 5.3 AC 1 is present. The exceptions are the QA-log and keyboard-checklist links, which their own stories add.
- Given the README, when it is read, then it states the OMML limitation, that the last write wins across tabs, and the storage-deletion warning, together in "Begrensninger".
- Given the README's screenshot command, when it runs on a fresh build, then it writes `notatoversikt.png` and exits 0, and `docker compose run --rm test` runs no extra test.
- Given every relative link in the README, when it is resolved from the repository root, then the target exists.

## Carried items

- `issues.md` 2026-11-12 ux-design: "Design" section with mockup PNGs. Partly carried: the documentation list links DESIGN.md and EXPERIENCE.md. The PNGs are dropped because they show old Microcopy (see the next item); the real screenshot replaces them.
- `issues.md` 2026-11-25 retro-tiltak-1-microcopy: `key-quiz` mockups show the old `quiz.wrong` text. Dropped: the README shows no mockups.
- `issues.md` 2026-12-03 sm-6-selvtest: the user chooses the number of flashcards as future work. Carried: the README task.
- `issues.md` 2026-12-02 epic-4-retrospektiv V1 (flags). Carried in part: the README flag line (Tor: keep the flags). The deviation row is re-deferred to 5.3b (`deferred-work.md`).
- `issues.md` items for D-2/D-34, D-23, D-36, D-37, D-38 and D-39 (planning documents). Re-deferred to 5.3b (`deferred-work.md`).
- `issues.md` 2026-11-28 provekjoring-ren-klon: belongs to Story 5.4. Not carried.

## Implementation Notes

- The README stays in Norwegian (existing language), the spec is in English.
- Root check (DR-6), 2026-12-03: `git ls-files` at the root gives exactly the list in the Code Map (`.claude .dockerignore .docs .env.example .gitattributes .github .gitignore .logs AGENTS.md CLAUDE.md README.md _bmad compose.yaml e2e proxy reference-notes scripts web`). No stray file; nothing changed. On disk the root also has `.env` and `.vscode/`, both git-ignored. `.gitignore` covers `node_modules/`, `.next/`, `out/`, `build/`, `dist/`, `test-results/` and `.env`; `e2e/out/` is ignored through `out/`.
- Screenshot script: `reducedMotion: "reduce"` in `screenshot.config.ts` makes the reference jump scroll at once (`ReferenceJump.tsx` uses smooth scrolling otherwise). The script then scrolls the window back to the top so the top bar shows, and asserts the `mark` is still in the viewport. The PNG is not byte-identical between runs.
- Git Bash on Windows rewrites the `-v "$PWD/...:/repo/e2e/out"` argument (MSYS path conversion): the run exits 0, but the PNG never reaches the host. With `MSYS_NO_PATHCONV=1` it works. The README says so under the command. The existing contract command (`-v "$PWD/web/api:/repo/web/api"`) has the same exposure in Git Bash; not changed here.
- Final verification (2026-12-03, after the review patches, rebuilt with `docker compose --profile test build`): `docker compose run --rm test` exit 0. Vitest 70 files / 1105, pytest 231, Playwright 228 passed and 6 skipped (the flag-off tests), so no `*.shot.ts` ran. README: 18 unique relative link targets, all exist. Screenshot script re-run by the implementer with `MSYS_NO_PATHCONV=1`: 1 passed, PNG rewritten.

## Spec Change Log

## Review Triage Log

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | blind | "Dokumentasjon" has no link to the product brief | medium | PRD DR-1 lists "planning documents (brief, PRD, UX, architecture, epics)"; the brief is missing from the list. | patch |
| 2 | blind | Planning docs are linked as if they match the app | medium | 41 of 43 deviations are still `done` until 5.3b; an examiner reading them meanwhile is misled. | patch (one-line caveat pointing to deviations.md) |
| 3 | blind, edge | Screenshot command claimed to work in PowerShell; `&&` fails in Windows PowerShell 5.1 | low | PS 5.1 has no pipeline chain operators; it is the default Windows shell. | patch |
| 4 | verification-gap, blind, edge | `screenshot.config.ts` comment points to a "Skjermbilde" heading that does not exist | low | The command sits under `## Kommandoer`. | patch |
| 5 | blind | Caption says P5 and 0 %, script asserts neither | low | Script clicks the first `Kilde: P\d+`; a Fixture change would silently change the image. | patch (assert both) |
| 6 | blind | "Begrensninger" misses the concept cap and that live mode sends text to a paid third party | low | `rules.py` caps 15 concepts, 1–2 per kind; Consent names OpenRouter. | patch |
| 7 | blind | "Videre arbeid" uses SM-6 / SM-C1 / Story 5.1 without explanation | low | IDs mean nothing to a reader without the PRD. | patch |
| 8 | blind | Sprint status has one 5.3 key; marking it `done` hides 5.3b and the QA log | medium | Only `deferred-work.md` holds the split. | patch (step 5 keeps the 5.3 key `in-progress` until 5.3b and the QA log land) |
| 9 | blind | Flag-off claim "entry point hidden" is untested | false | Flag-off is covered by Vitest one flag at a time (e.g. `web/app/page.test.tsx`, `NoteOverview.test.tsx`, `StorageSettings.test.tsx`); only the e2e flag-off tests are skipped. | reject |
| 10 | blind | Test counts and link-check result not recorded | low | Fix is to edit this build's spec. | reject (counts recorded at final verification anyway) |
| 11 | blind | Code Map and Implementation Notes list different `.gitignore` entries | low | Spec-only edit. | reject |
| 12 | blind | `page.evaluate(() => document.fonts.ready)` returns a non-serializable value | false | The run exits 0 and writes the PNG; Playwright awaits the promise and returns a plain value. | reject |
| 13 | edge, blind | On a Linux host the PNG is written root-owned through the bind mount | low | Only a developer regenerating the image meets it; fix adds `--user` plumbing. | reject |
| 14 | edge | Without the mount (or with Git Bash path rewrite) the script exits 0 and the PNG is lost | low | README already documents the Git Bash case; a guard adds a branch for a rare developer path. | reject |
| 15 | edge | README quotes only the plural Panic line; n = 1 shows `panic.startOne` | low | The README describes the feature, not every Microcopy variant. | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm -v "$PWD/.docs/screenshots:/repo/e2e/out" test bash -c "cd e2e && npx playwright test -c screenshot.config.ts"` -- expected: exit 0, PNG written.
- `docker compose run --rm test` -- expected: green, same test counts as before.
- A link check script (scratchpad) over `README.md` relative links -- expected: every target exists.
- Follow-up (Tor, 2026-12-03): the Git Bash note is replaced by two Compose services on the test image, `screenshot` and `contract`, with their bind mounts in `compose.yaml`, so no shell rewrites them. README and the CI contract step now use `docker compose run --rm --build screenshot` and `docker compose run --rm contract`. Both ran from Git Bash (no `MSYS_NO_PATHCONV`) and Windows PowerShell 5.1 and wrote into the repo; `schema.d.ts` regenerated with identical content (LF vs the CRLF checkout only). Full suite after rebuild: Vitest 1105, pytest 231, Playwright 228 passed, 6 skipped.
