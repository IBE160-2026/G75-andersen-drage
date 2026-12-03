---
title: 'Story 5.3b-2: PRD, architecture spine and epics match the delivered app'
type: 'chore'
created: '2026-12-03'
baseline_commit: 'ce6b1b46c0b1e81995458667e66e392ab0937918'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 5.3 AC 2 and DR-9 require the planning documents to match the app. 5.3b-1 did the UX documents. The PRD, the spine and `epics.md` still describe the plan (27 rows D-6 to D-43 still `done`). "Should-feature cuts" is empty.

**Approach:** Update the three documents to describe the app as built, marked `(D-n)`. Set the rows `reconciled`. Fill "Should-feature cuts", add the AD-20 note and a README line.

## Boundaries & Constraints

**Always:**
- Style (Tor, 2026-12-03): the spine and `epics.md` are rewritten with `(D-n)` at each change. The PRD keeps its requirement text and gets dated notes in place, `*Note (2026-12-03, D-n):*`, plus a §12 entry. Bump `updated:` in the PRD and the spine.
- The deviation row is the source. Where the row and the code disagree, the code wins; record it in Implementation Notes.
- A row becomes `reconciled` when every document it names is done, including the 5.3b-1 UX part. Remove the "UX part reconciled (5.3b-1)" suffix and its legend sentence.
- "Should-feature cuts" (Tor, 2026-12-03; epic-4 retro V1): nothing cut; all six flags `true` and kept; flag-off e2e tests skipped while the flags are on; flag practice per AD-17.
- AD-20 note (`deferred-work.md` › item-18): Simpler takes its mode from the Note key (`isDemoKey`), not the Demo Mode setting.

**Never:**
- No change to code, tests, EXPERIENCE.md, DESIGN.md, mockups or done specs (the spec-3-6 half of item-18 is dropped).
- No change to PRD values or thresholds. No new decision: a row that needs one stays `done` with a note.

</frozen-after-approval>

## Code Map

- `.docs/deviations.md` -- read rows with a script (long cells); "Should-feature cuts" at line 53.
- `prd.md` (`prds/prd-G75-…/`) -- note style at lines 201, 451. FR-4: D-30 · FR-6: D-6 · DR-2: D-10 · SM-1: D-43 · §10 OQ1: D-15 · §12 at line 602.
- `ARCHITECTURE-SPINE.md` -- AD-3: D-6, D-43 · AD-6: D-6, D-8, D-21, D-33 · AD-9: D-30 · AD-10: D-32, D-35 · AD-12: D-15, D-21, D-33 · AD-13: D-33, D-42 · AD-14: D-7 · AD-16: D-9 · AD-20: item-18 · AD-21: D-18, 19, 20, 22, 29, 30, 31, 34, 36, 37, 41.
- `epics.md` -- UX-DR19: D-25 · Story 1.1: D-10 · 2.2: D-23 · 2.4: D-20, D-22, D-23 · 2.5, 3.5: D-26 · 3.1: D-36 · 3.4: D-31 · 3.7: D-35. AD summary (lines 81-101): change a line only where a reconciled row contradicts it.
- Flag-off tests: `e2e/archive.spec.ts:356`, `e2e/importance.spec.ts:114`, `e2e/round.spec.ts:1549`.
- `README.md:215` (Dokumentasjon › Planlegging) -- reword in Norwegian. The README part of D-42 is already done (line 185).

## Tasks & Acceptance

**Execution:**
- [x] Scratchpad script -- list the non-`reconciled` rows and their docs; re-run it at the end.
- [x] `ARCHITECTURE-SPINE.md`, `prd.md`, `epics.md` -- the edits in the Code Map.
- [x] `.docs/deviations.md` -- statuses, suffix and legend, "Should-feature cuts".
- [x] `README.md` -- the Dokumentasjon line.
- [x] Close the carried items at their source, citing 5.3b-2.

**Acceptance Criteria:**
- Given the script, when it runs, then D-1 to D-43 are all `reconciled`, apart from the cases listed in Implementation Notes.
- Given a reconciled row, when the sections it names are read, then they describe the shipped behaviour with `(D-n)`; in the PRD that is a dated note.
- Given "Should-feature cuts", when read, then it says nothing was cut and the six flags are kept, and it names the skipped flag-off tests.
- Given AD-20 and the README, when read, then AD-20 has the Note-key note and the README says the documents match the app.

## Carried items

- `deferred-work.md` › spec-5-3-complete-readme (5.3b), spec-5-3b1 (5.3b-2), spec-fix-retro3-item-18. Carried; remove them when done.
- `deferred-work.md` › spec-5-3b1 `StorageSettings.tsx` comment: a code change. Not carried.
- `issues.md`: story-4-6 (D-34), retro3-f7 (D-36), story-4-5 (D-37), epic-4 retro V1, story-5-3-readme. Carried; tick them when done.
- `issues.md` 2026-11-25: Tor's reads of D-18, D-20, D-22, D-23. Carried as a manual check.
- `sprint-status.yaml`: no open action items.

## Implementation Notes

- **Row count:** 26 rows were `done`, not 27 as the Intent says (D-6 to D-10, D-15, D-18 to D-23, D-25, D-26, D-29 to D-37, D-41 to D-43). All are `reconciled`; the script lists none left.
- **Code checks:** the row text matched the code where checked: `RoundRecordSchema` (`web/storage/records.ts:83`), `config.py` (`PROMPT_VERSION` 4, `MAX_OUTPUT_TOKENS` 8 000, `SIMPLER_MAX_OUTPUT_TOKENS` 1 000, `MAX_BODY_BYTES`), `api/simpler.ts:53` (`isDemoKey`), timeout defaults 40 / 15 s.
- **Spine beyond the named sections:** Stack "Model (provisional)" and the Deferred row "Final model and timeout values" also contradicted D-15; both updated. AD-21 got a "Showing a Round" rule (D-18, D-23) and a fuller Interrupted Rounds rule (D-26, D-29).
- **epics.md AD summary:** AD-3, AD-10, AD-13, AD-14, AD-16, AD-20 and AD-21 lines updated (each contradicted a reconciled row). FR inventory lines keep the PRD text, like the PRD.
- **D-42:** its README part was already done (`README.md:185`); the spine part closes it.
- **Carried items closed:** five `issues.md` items ticked, three `deferred-work.md` entries removed.

## Spec Change Log

## Review Triage Log

Pass 1 (2026-12-03): Blind Hunter (BH, 13), Edge Case Hunter (EC, 8), Verification Gap (VG: no gaps; docs only, no code reads these files).

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | BH | "Should-feature cuts" says "the table has no rows", but the section has no table | low | Only the intro line exists. | patch |
| 2 | BH | AD-13 credits the 1 000-token Simpler cap to D-42 | low | D-33 sets it; `SIMPLER_MAX_OUTPUT_TOKENS` (`config.py:20`). | patch |
| 3 | BH | Deferred row cites D-42 for the timeout defaults | low | D-42 says nothing on timeouts; now cites `config.py`. AD-7 wording is pre-existing. | patch |
| 4 | BH | AD-10 skip rule omits D-35's own limit (three paths still write a skipped Note) | medium | D-35 and `deferred-work.md` › item-17. | patch |
| 5 | BH | AD-9 lookup omits the no-Consent half of D-30 | low | D-30: without Consent the lookup never waits. | patch |
| 6 | BH | `epics.md` Story 3.3 still contradicts D-30 (Demo hit, lookup before the gate) | low | AC at the Story 3.3 block; D-30 names no epics, but the intent is "documents match the app". | patch |
| 7 | BH | Stories 4.5 and 4.6 not updated for D-41 and D-34 | low | 4.5 lacked un-archive, picker and Round checks; 4.6 said "eligible" and only `panic.start`. | patch |
| 8 | BH | PRD: D-6 note under FR-6, not FR-7; FR-20 and FR-22 have no notes | low | FR-20 already states the FR-18 exception; its keys line was stale. FR-22 lacked Rounds/un-archive. | patch (move D-6 note to FR-7, notes on FR-20 and FR-22, §12 entry) |
| 9 | BH | PRD FR-4 note "only restores from Arkiv" misreadable | low | Reworded to "writes nothing but `archived: false`". | patch |
| 10 | BH | Rows set `reconciled` before Tor's read (manual check) | false | The ticked `issues.md` items are not the D-18/20/22/23 read items, which stay open; reconciliation does not depend on the read. | reject |
| 11 | BH, EC | README claims every change carries a D-n (AD-20 cites retro item 18), says "Story 5.3b", and dropped the precedence sentence | low | AD-20 note cites epic-3 retro item 18. | patch (wording, 5.3b-1 og 5.3b-2, precedence kept) |
| 12 | BH | `epics.md` DR-2 inventory line still says a failing run blocks merge | low | Line 68 vs Story 1.1 (D-10). | patch (D-10 marker) |
| 13 | BH, EC | Flag-off tests: hard-coded line numbers; claims three flags have no flag-off test | low | `shortcuts.spec.ts:179`, `storage.spec.ts:306`, `theme.spec.ts:295` exist. | patch (six tests, by file and title, no line numbers) |
| 14 | EC | Spec-3-6 half of the item-18 entry dropped silently | false | Dropped by the frozen Never rule and listed under Carried items. | reject |
| 15 | EC | AD-21 Interrupted Rounds omits "with every Item in it" | low | D-29. | patch |
| 16 | EC | No tie rule for equal `startedAt` | low | Negligible in use; adds detail beyond the deviation. | reject |
| 17 | EC | AD-20 note: a closed gate on Simpler shows `simpler.fail` | low | `api/simpler.ts:79`. | patch |
| 18 | EC | Intent says 27 rows, 26 were `done` | low | Fix edits this spec; already in Implementation Notes. | reject |

## Verification

**Commands:**
- Scratchpad deviation script -- expected: no `done` row outside Implementation Notes.

**Manual checks:**
- Tor reads D-18, D-20, D-22, D-23 and the passages rewritten from them -- P or F in the session log.

**Manual check status (2026-12-03):** Tor read D-18, D-20, D-22, D-23 and the rewritten passages (spine AD-21, `epics.md` Stories 2.2 and 2.4): P on all four. Logged in `.logs/lysebo/919-2026-12-03-12-28-33-story-5-3b2-planleggingsdokumenter.md`.
