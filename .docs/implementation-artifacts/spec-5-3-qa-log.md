---
title: 'Story 5.3: QA log of defects in AI-generated code (DR-8)'
type: 'chore'
created: '2026-12-03'
baseline_commit: '363c8d776d37b4a2a475384c8502fd7e3569ef76'
status: 'done'
route: 'dispatch'
review_loop_iteration: 1
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** DR-8 requires `.docs/qa-log.md`, recording each defect found in AI-generated code with what was wrong, how it was found and how it was fixed. The file was never created. The findings exist only in the "Review Triage Log" of each spec: 233 rows routed `patch` in 37 specs (1 high, 61 medium, 171 low). The README cannot link the QA evidence the examiner is meant to read.

**Approach:** Write `.docs/qa-log.md` in English from the triage logs and the fresh-clone rehearsal. Then add its link to README › Dokumentasjon, in Norwegian like the rest of the README.

## Boundaries & Constraints

**Always:**
- Decision (Tor, 2026-12-03): every `patch` finding with verdict `high` or `medium` gets its own row. `low` patches are counted per spec, with a link to that spec's triage log.
- Decision (Tor, 2026-12-03): add defects found outside code review from the manual passes in `.docs/qa/`. These are the fresh-clone rehearsal's README findings R1–R5. State that the Story 2.x manual passes found no F. AGENTS.md pitfalls and retro findings are not separate sources; the fix specs' triage logs already cover the retro fixes.
- Decision (Tor, 2026-12-03, after review): three fix PRs corrected AI-code defects with no spec or triage log: #7 (`system.md` lost the JSON escapes for `<` `>` `&`), #65 (archive toast race in an e2e test) and #68 (skip-link focus race in an e2e test). Add them as rows under "Found outside code review", taken from their PR descriptions. #47 is a process rule in AGENTS.md, not a code defect, so leave it out. Extend the existing file; do not regenerate it.
- A defect is a triage row whose route starts with or contains `patch`, because a `patch` route means the change under review caused it. `defer`, `reject` and `false` rows are not defects in this log.
- Each row gives the spec (relative link), the PR (`#N` linked to `https://github.com/IBE160-2026/G75-andersen-drage/pull/N`), the severity, what was wrong, how it was found (review layer: Blind Hunter, Edge Case Hunter, Verification Gap, or manual) and how it was fixed. Take every fact from the triage row or that spec's Implementation Notes. Never invent a fix that is not written there. If the row does not say how it was fixed, write "patched in the PR".
- Totals in the file must match a count over the triage logs. Record the counting method in a short "How this log was built" section.

**Never:**
- No change to the specs, app code or tests.
- No row for a finding the triage did not route to `patch`.
- No new tooling committed to the repo. Extraction runs as a one-off script in the scratchpad.

</frozen-after-approval>

## Code Map

- `.docs/implementation-artifacts/spec-*.md` › `## Review Triage Log` -- the source. Header variants: `# | Finding | Verdict | Evidence | Route`, `ID | Finding | …`, `# | Source | Finding | Verdict | Route / Evidence`, `# | Layer | Finding | Verdict | Evidence | Route`, `# | Finding (source) | …`. Find the columns by the header names containing "verdict" and "route", not by position. Layer abbreviations: BH or blind = Blind Hunter, EC, ECH or edge = Edge Case Hunter, VG = Verification Gap. Some specs have several passes (loopbacks): count each patch row once.
- Specs with no triage rows (oneshot or refactor): `spec-retro3-item-17/20/21`, `spec-retro2-item-12`, `spec-fix-start-round-under-readiness`, `spec-fix-retro3-item-18`, `spec-fix-retro3-f7`, `spec-fix-gate-waits-for-status`, `spec-fix-demo-mode-empty-passages`. List them as "no findings logged".
- PR mapping: `git log --merges main` subjects `Merge pull request #N from …/<branch>`. The branch name gives the story or fix (for example #26 `feat/story-2-2-flashcards` → spec 2.2, #24 `fix/regenerate-keeps-user-fields`, #67 `fix/retro4-item-23-…`, #71 `story/5-3-complete-readme`).
- `.docs/qa/fresh-clone-rehearsal-2026-11-28.md` › README findings R1–R5. Its PR is #34 `docs/fresh-clone-rehearsal-m2`.
- `.docs/qa/story-2-*-manual-pass.md` -- Findings tables hold only N or O rows (notes, observations), no F.
- `README.md` › `## Dokumentasjon` -- add the QA-log bullet. The "Tester" bullet is the right neighbour.
- `.docs/implementation-artifacts/deferred-work.md` -- the qa-log entry this spec closes (source_spec `spec-5-3-complete-readme.md`).

## Tasks & Acceptance

**Execution:**
- [x] Scratchpad script -- parse every triage log, list patch rows with spec, verdict, layer, finding, evidence and route, and print totals per verdict and per spec.
- [x] `.docs/qa-log.md` -- include these parts:
  - A short intro: DR-8, and what counts as a defect.
  - A summary with the totals per severity, the number of specs and the number of PRs.
  - "Defects (high and medium)": one table row per defect, grouped by epic, in story order.
  - "Low-severity defects per spec": a count per spec with a link.
  - "Found outside code review": R1–R5, and the Story 2.x passes with no F.
  - "Specs with no findings logged".
  - "How this log was built".
- [x] `README.md` -- in "Dokumentasjon", add a bullet linking `.docs/qa-log.md` (Norwegian).
- [x] `.docs/implementation-artifacts/deferred-work.md` -- remove the qa-log entry and cite this spec.

**Acceptance Criteria:**
- Given `.docs/qa-log.md`, when the patch rows are recounted from the triage logs, then the high, medium and low totals match the file's summary.
- Given any high or medium row, when its spec's triage row is read, then the finding, how it was found and the fix agree with it.
- Given every link in `.docs/qa-log.md` and the new README bullet, when resolved, then the target exists (relative links) or has a PR number from `git log --merges main`.

## Carried items

- `deferred-work.md` › source_spec `spec-5-3-complete-readme.md`, "Create `.docs/qa-log.md` (DR-8)". Carried: the whole spec, closed in the last task.
- `issues.md` 2026-12-03 story-5-3-readme: "lag .docs/qa-log.md … og lenk den i README". Carried: closed when done.

## Implementation Notes

- **Count differs from the Intent's estimate.** The rule as written (route starts with or contains `patch`; severity = first word of the verdict) gives 237 patch rows: 1 high, 62 medium, 174 low, in 37 specs and 37 PRs. The Intent's 233 (1/61/171) was not reproduced. Three rows explain three of the four extra: Story 2.2 VG1 has verdict `medium (pre-verified)` (counted as medium), Story 3.4 VG1/BH11 has `low (gap)` (counted as low), and Story 5.1 row 3 is routed "defer (deferred-work.md); doc comment patched" (contains `patch`, counted as low). The fourth is Story 1.4 BH7 (low): it has unescaped `|` inside a code span, so a split that ignores code spans loses it (236 / 173 low). Story 2.1 VG3 ("patch attempted … deferred") counts by the starts-with rule; its row says it was deferred. The file states the rule and the edge cases in "How this log was built".
- **Fix column:** taken from the triage row's route or evidence, or from the spec's Implementation Notes where they name the change (Stories 1.4 BH8 and BH3, 1.5 EC10/BH11); otherwise "Patched in the PR".
- **Closes** `deferred-work.md` › source_spec `spec-5-3-complete-readme.md`, "Create `.docs/qa-log.md` (DR-8)": entry removed, closed by this spec.
- Scratchpad scripts (not committed): `parse.py` (triage rows → totals), `defects.py` + `gen.py` (writes `.docs/qa-log.md`), `links.py` (link check: 256 links, 0 bad). After review: rows for fix PRs #7, #65 and #68 added under "Found outside code review" (Tor's decision), summary shows code review + outside = 245, and the 7 not-fully-fixed patch rows are listed under "Edge cases".

## Spec Change Log

## Review Triage Log

Pass 1 (2026-12-03): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG: no gaps).

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | BH, EC | Fix PRs #7, #65, #68 corrected AI-code defects with no spec, so they are missing; the frozen premise "fix specs cover retro fixes" is wrong for them | medium | `gh pr view 7/65/68`: prompt escapes lost, two e2e races; no spec or triage log. | intent_gap → Tor: add them (decision in frozen block); existing file kept and extended |
| 2 | BH, EC | Summary has no grand total; rehearsal defects only in prose | low | Severity table stops at "Total from code review". | patch |
| 3 | BH, EC | Counted defects read as fixed, but some were deferred or only partly fixed | medium | 2.1 VG3 "patch attempted … deferred"; 5.1 row 3 doc comment only. | patch (list in Edge cases, count in Summary) |
| 4 | EC | Recount by the stated method gives 236/173, not 237/174 | low | 1.4 BH7 has unescaped pipes in a code span; checked: its route is `patch`, so 174 is right. | patch (state the rule in "How this log was built") |
| 5 | BH | Merged IDs ("B8a, E6, E7, E8") unclear: one triage row or several | low | Rows are single triage rows with co-reporters. | patch (state it) |
| 6 | BH | README bullet says every defect has what/how/fix; low ones are only counted | low | 174 low have count only. | patch |
| 7 | BH | Double blank line before "### Epic 1" | low | Cosmetic. | patch |
| 8 | BH, EC | Frozen Intent says 233 (1/61/171), file says 237 | low | Intent was the planning estimate; the fix edits this spec. | reject (explained in Implementation Notes) |
| 9 | BH, EC | `deferred-work.md` entry removed without a citation there | low | The commit message names this spec; a citation line in a list of open items adds noise. | reject (cited in the commit) |
| 10 | BH | `issues.md` item still open; sprint status not updated | low | Closed by the session log; 5.3 stays `in-progress` until 5.3b (handled in step 5). | reject (handled at close) |
| 11 | BH | Link check does not cover anchors | false | `links.py` checked anchors as well (implementer report: anchors exist). | reject |
| 12 | BH | This spec's own review findings are excluded from the log | low | Self-reference; fix edits this spec or loops forever. | reject |
| 13 | BH | Spec Code Map legend lacks B/E/V | low | Spec-only edit; the log states the mapping. | reject |
| 14 | EC | Rows marked patch but fixed outside the PR or docs-only (e.g. 1.3 B6 "patch (done)") overcount | maybe-false | Would need each such row's PR diff; would only be low. | reject |

## Verification

**Commands:**
- Re-run the scratchpad count -- expected: totals equal the summary in `.docs/qa-log.md`.
- A link check over `.docs/qa-log.md` and `README.md` relative links -- expected: every target exists.
