---
title: 'Story 3.2: Readiness Score and gap note'
type: 'feature'
created: '2026-11-30'
baseline_commit: 'c467912552ea43ffc605ca6fbbdc1acaf37a9fed'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The student cannot see how ready they are for a Note, or how many Key Concepts the app could not cover, so a good Round can be trusted more than it should be.

**Approach:** A pure `core/readiness` gives known ÷ eligible as a whole percent plus the not-covered count. It is computed on every render, never stored, and shown with its gap note in the top bar (desktop), the Status strip (mobile), at `headline` size on Notatoversikt, and on each 'Dine notater' row. Refs: FR-19, FR-25 · AD-3, AD-21 · NFR-9 · UX-DR5, UX-DR6, UX-DR19, UX-DR29.

## Boundaries & Constraints

**Always:**
- `readiness(concepts, progress) → { percent: number | null; notCovered: number }`. Eligible = `covered` concepts. Known = eligible concepts whose progress row has `state: "known"`. Rows for unknown or not-covered concept IDs are ignored. Halves round up, in integer math (5/8 → 63, 1/8 → 13). `percent` is `null` with zero eligible.
- Microcopy (approved texts, D-28): `readiness` = "Klar for eksamen [{n} %]", where `[..]` marks the value rendered in `<strong>` with `accent-strong`, kept on one line. `readiness.gap` = "{k} begreper uten verifiserte elementer" (new key, split from `readiness`). `readiness.gapOne` = "1 begrep uten verifiserte elementer".
- The gap note renders right after the score in the same element whenever `notCovered ≥ 1`. `percent === null` renders nothing at all: no score and no gap note (Notatoversikt already shows `err.noConcepts`).
- Top bar: score + gap note on the right before 'Innstillinger', ≥ 768 px only, only while a NoteSession is set. Status strip (< 768 px, 'Studier' tab): Note name, then score + gap note. Notatoversikt: `headline` block at the top of the study panel, above the start block (D-25). It is plain text and adds no Tab stop.
- Live: NoteSession carries the Note's progress rows. Notatoversikt, Round and Resultat load them (a failed read gives `[]`, i.e. 0 %). Each stored mark or answer on the Round screen updates the session row, so the top bar and strip change at once.
- Row meta: `row.lastPractised` · score · gap note (only when > 0), joined with " · ". A Note with an unreadable Study Set or zero eligible concepts shows only `row.lastPractised`.
- `listNotes` reads each listed Note's Study Set (`currentCacheKey`) and progress rows in the same read, with no extra Proxy call.

**Never:** a stored readiness field or a new IndexedDB version; showing "0 %" or "NaN" with zero eligible; a gap note without its score; Banner, cache hit or Importance (3.5, 3.3, Epic 4); `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | Concepts / progress | Expected |
|----------|---------------------|----------|
| 5 of 8 known | 8 covered, 5 `known` | "Klar for eksamen 63 %", no gap note |
| Gap | 7 covered (0 known) + 2 not covered | "… 0 %" + "2 begreper uten verifiserte elementer" |
| One gap | 1 not covered | `readiness.gapOne` |
| Before first Round | no rows | 0 % |
| Zero eligible | all not covered | nothing shown (top bar, strip, overview, row) |
| Stale rows | row for a pruned concept | ignored |
| Mark in Round | 'Kunne det' on new concept | top bar recomputes on the next render, nothing persisted besides the row |

</frozen-after-approval>

## Code Map

- `web/core/readiness.ts` (+ test, new) -- pure; inputs `Pick<VerifiedKeyConcept,"id"|"covered">[]` (`core/types.ts:59`) and `Pick<ConceptProgress,"keyConceptId"|"state">[]` (`core/round.ts:9`).
- `web/components/ReadinessScore/ReadinessScore.tsx` (+ `.module.css`, test, new) -- `variant: "bar" | "headline" | "inline"`. Split `[..]` as in `ConsentNotice.tsx:14`. Tokens: `readiness-value` (`accent-strong`), gap `ink-muted`; headline per mockup `key-overview.html:184-187`.
- `web/components/NoteSession/NoteSession.tsx` -- add `progress` to the session and an `updateProgress(row)` that merges one row by `keyConceptId` into the current session.
- `web/components/TopBar/TopBar.tsx` (+ css) -- render `bar` from session before `<nav>`; hide below 768 px.
- `web/components/StudyLayout/StudyLayout.tsx:98` -- the strip reads the session readiness after `note.title`.
- `web/components/NoteOverview/NoteOverview.tsx:96` -- `headline` above the start block (the comment there marks the slot).
- `web/app/notat/[noteHash]/page.tsx`, `runde/[roundId]/page.tsx`, `resultat/page.tsx` -- pass `progress` into `setSession`. Resultat adds `readConceptProgress` to `loadRecords` (failure → `[]`).
- `web/components/Round/Round.tsx` `keep()` (~:121) -- also call `updateProgress(row)`.
- `web/storage/db.ts:246` `listNotes` -- return `NoteListEntry = { note, concepts: {id,covered}[] | null, progress: {keyConceptId,state}[] }`; one `readonly` tx over `notes`, `studySets`, `conceptProgress`; invalid set → `concepts: null`, invalid row left out.
- `web/app/page.tsx:56,156,199` -- sort and filter `entries.map(e => e.note)` (`sortNotes` / `notesForMode` are generic); pass readiness to `NoteRow`.
- `web/components/NoteRow/NoteRow.tsx` -- meta joins the label and the `inline` readiness.
- `web/i18n/messages.ts` -- `readiness`, `readiness.gap`, `readiness.gapOne`.
- `e2e/notat.spec.ts` (`studySet()`, `openOverview`, Tab-order test :210, which needs no change because no stop is added), `e2e/seed.ts` (`seedNoteRecords`, progress seeding), `e2e/round.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `web/core/readiness.ts` + test -- every matrix row, plus 1/8 → 13, 2/3 → 67, shaky is not known.
- [x] `web/i18n/messages.ts` -- the three keys.
- [x] `web/components/ReadinessScore/*` + test -- strong value, gap one/many/none, null renders nothing.
- [x] `NoteSession`, the three Note pages and `Round.tsx` -- progress in the session, live update; extend `RoundScreen.test.tsx` (a mark updates the session progress).
- [x] `TopBar`, `StudyLayout`, `NoteOverview` -- placements; extend `NoteOverview.test.tsx` (headline before 'Start runde', none when zero eligible).
- [x] `web/storage/db.ts` + `db.test.ts` -- `listNotes` entries (set missing → `concepts: null`, invalid row dropped); update existing callers and tests.
- [x] `web/app/page.tsx`, `NoteRow` + `page.test.tsx` -- row meta with score and gap note, gap hidden at 0.
- [x] `e2e/notat.spec.ts` -- seeded Note with 1 not-covered concept and progress: 1280 top bar + headline text, 390 strip text; zero eligible → no "Klar for eksamen"; Start row meta; axe 1280/320.
- [x] `e2e/round.spec.ts` -- mark 'Kunne det' → top bar percent rises without reload.
- [x] `.docs/deviations.md` D-28 (`[..]` value marker, `readiness.gap` key split, null renders nothing, rows without a set); EXPERIENCE.md › Microcopy `readiness` row; README feature bullet.

**Acceptance Criteria:**
- Given an open Note with ≥ 1 eligible concept at 1280 px, when Notatoversikt, Round or Resultat renders, then the top bar shows the score with its gap note, and Notatoversikt also shows it at `headline` size above 'Start runde'.
- Given 320 px, when the 'Studier' tab shows, then the Status strip holds Note name + score + gap note with no horizontal scroll, and the top bar holds no score.
- Given a mark or answer is stored, when the screen re-renders, then the score reflects it, and no store holds a readiness value.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open sprint-status `action_items` for "3.2", "Story 3.2", "Epic 3", FR-19, AD-21, UX-DR5/6/19/29, "Readiness", "gap note".
- `deferred-work.md › spec-fix-start-round-under-readiness` (place the score above the start block; update the Tab-order test if a stop is added): carried in Code Map (NoteOverview) and AC 1. The score is text and adds no stop, so `e2e/notat.spec.ts:210` stays unchanged.
- `epic-2-retro-item-16` (shared route-page loading and e2e helpers): not triggered, because 3.2 adds no route page or e2e spec. It stays deferred to Story 4.3.
- `epic-2-retro-item-13` (3.3), `item-14` (3.5), `issues.md` FR-4 retry bypass (3.3): these name other stories and are not carried.

## Implementation Notes

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-30): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG). Full suite before patches: Vitest 671, pytest 173, Playwright 167 green.

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| EC1/BH1 | Resultat puts the Round's own Study Set (`round.cacheKey`) in the session, so after a regenerate its score differs from Notatoversikt | false | `saveStudySet` deletes every other set of the Note when the key changes (`db.ts` ~:197), so an older Round's Resultat becomes `note.missing`; under the same key the set is the current one. | reject |
| EC2 | `listNotes`: if a `get`/`getAll` rejects, `tx.done` rejects unhandled | low | Real: `tx.done` is only awaited after `Promise.all`. Direct fix, using the file's own `done` / `abortQuietly` pattern. | patch |
| EC3 | Set at `currentCacheKey` with another Note's `noteHash` gives a foreign score | false | The cache key starts with the Note Hash (`{noteHash}:{promptVersion}:{model}`), so only a hand-made record could do that. | reject |
| BH2 | Round page `readConceptProgress` has no `.catch`, so a rejection hangs the page | false | Pre-existing line. `withDb` catches every error and resolves `FAILED` (`db.ts:145-157`), so it never rejects. | reject |
| VG1/BH4 | Resultat's top-bar score is untested (AC 1) | low | Pre-verified gap: no e2e opens Resultat and checks the banner. | patch |
| VG2 | Round-screen score is only tested from 0 %, so stored `known` rows dropped from the session would go unnoticed | low | Pre-verified gap: `round.spec.ts` "Story 3.2" starts with no rows, and `mergeProgress([], row)` still gives 25 %. | patch |
| BH3 | Quiz answer / falling score not tested | low | Both paths go through the same `keep()` → `updateProgress`, which the mark test covers. | reject |
| BH5 | TopBar keeps an empty wrapper with zero eligible and has no `noteHash` guard | low | The empty span only carries the auto margin, so the layout is unchanged. The session is always the open Note. No user-visible effect. | reject |
| BH6 | No 768 px top-bar check | low | `.topBar` wraps (`flex-wrap: wrap`). Manual check 1 covers the desktop bar. | reject |
| BH7 | `ReadinessScore.module.css` uses raw `1.171875rem`, `2px`, `0.875rem` | low | Real: README › Designtokens says components use only `var(--token)`. Direct fix with existing tokens. | patch |
| BH8 | Story 3.1 row-meta regex in `round.spec.ts` accepts any percent | low | Real: the seeded concepts and answers are known, so the exact text is a direct correction. | patch |
| BH9 | Spec `in-review` vs sprint-status `in-progress`; empty sections | false | Sprint-status moves to `review` at step 5, as in 3.1 (BH9). The sections are filled by this workflow. | reject |
| BH10 | `listNotes` fully validates every Study Set for `{id, covered}` | low | Same validation as Notatoversikt (an invalid set is `note.missing` there too), so the row and the overview agree. The cost is negligible at student scale. | reject |
| BH11 | README says only "stiger"; Resultat not listed | low | Direct doc correction. | patch |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green (Vitest, pytest, Playwright, lint, typecheck).

**Manual checks:**
- Notatoversikt at 1280 px with a seeded gap: top bar "Klar for eksamen 0 %" + gap note before 'Innstillinger'. The headline block sits above 'Start runde'. Tab from the `h1` reaches 'Start runde' first.
- Same Note at 320 px, 'Studier' tab: the strip wraps without horizontal scroll and score and gap note stay together. 'Mer' still works.
- In a Round, mark 'Kunne det': the score in the top bar or strip rises at once.
- 'Dine notater' at 320 px: row meta "Sist øvd … · Klar for eksamen n % · k begreper …" wraps inside the row, and the focus ring still surrounds the row.
