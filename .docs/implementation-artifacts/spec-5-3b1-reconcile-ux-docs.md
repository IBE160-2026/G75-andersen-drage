---
title: 'Story 5.3b-1: UX documents match the delivered app'
type: 'chore'
created: '2026-12-03'
baseline_commit: '363c8d776d37b4a2a475384c8502fd7e3569ef76'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-5-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Story 5.3 AC 2 requires the planning documents to match the delivered app. EXPERIENCE.md and DESIGN.md still describe the plan. `.docs/deviations.md` has 27 rows that name them (D-1 to D-41), still `done` (decided and built, but the document is not updated). D-3 also names EXPERIENCE.md and is still `planned`, although it shipped. The examiner reads these documents to judge the product against its plan.

**Approach:** Update EXPERIENCE.md and DESIGN.md so they describe the app as built, and mark each change with its deviation. Make the EXPERIENCE.md Microcopy table match `web/i18n/messages.ts`, then set the deviation rows' status.

## Boundaries & Constraints

**Always:**
- Decision (Tor, 2026-12-03): 5.3b is split. This spec (5.3b-1) covers EXPERIENCE.md, DESIGN.md and the mockups. 5.3b-2 covers the PRD, the spine, `epics.md`, "Should-feature cuts" and the README line (`deferred-work.md`).
- Decision (Tor, 2026-12-03): rewrite the text so it describes the delivered app, and put `(D-n)` at each change. Keep the documents' structure, voice and English.
- Decision (Tor, 2026-12-03): the mockups and wireframes stay as design history. EXPERIENCE.md › Known drift gets an item saying they show older text and hints (for example `quiz.wrong` in `key-quiz`, the D-40 hints), and that the delivered app and the README screenshot are what count.
- The Microcopy table matches `web/i18n/messages.ts`:
  - every key in `messages.ts` has a row, and its string is the shipped string;
  - a row for a key that does not exist is renamed, split or removed according to its deviation;
  - Norwegian strings are copied byte for byte from `messages.ts`, never retyped.
- Deviation status:
  - a row whose "Docs to update" names only UX documents becomes `reconciled`;
  - a mixed row stays `done`, and its "Docs to update" cell gets the suffix "UX part reconciled (5.3b-1)";
  - D-3 becomes `reconciled`.
- Fix the D-37 text: the export picker uses `sortNotes` order, not "'Dine notater' order" (epic-4 retro, line 81).

**Never:**
- No change to app code, tests, the PRD, the spine or `epics.md`.
- No change to the mockup HTML or PNG files.
- No new UI decision. Where the app and a deviation disagree, the app wins; record the case in Implementation Notes.

</frozen-after-approval>

## Code Map

- `.docs/planning-artifacts/ux-designs/ux-G75-andersen-drage-2026-11-10/EXPERIENCE.md` (442 lines):
  - Microcopy at line 97: columns Key / State / Norwegian string; rows marked *(approved)* (date).
  - Also update Component Patterns (209), State Patterns (255), Key Flows (319), Open Items (409) and Known drift (427, numbered list, last item 12).
- `.docs/planning-artifacts/ux-designs/ux-G75-andersen-drage-2026-11-10/DESIGN.md` -- D-29 Banner, D-38 Overflow menu, D-40 Quiz Question / Keyboard hint.
- `web/i18n/messages.ts` -- 166 shipped keys, with comments naming the deviation for many keys. This is the source of truth for strings.
- `.docs/deviations.md` -- rows D-1 to D-41. The "Docs to update" column (second to last) says which section to change, and the status column is last. UX-only rows: D-1, 2, 4, 5, 11, 12, 13, 14, 16, 24, 27, 28, 38, 39, 40 (and D-3). Mixed rows: D-18, 20, 22, 23, 25, 29, 31, 32, 33, 34, 37, 41.
- `web/storage/` export picker (`StorageSettings.tsx:34`, `sortNotes`) -- the fact for the D-37 order fix.

## Tasks & Acceptance

**Execution:**
- [x] Scratchpad script -- diff the Microcopy table against `messages.ts`, then list missing keys, extra keys and string mismatches.
- [x] `EXPERIENCE.md` -- Microcopy rows to match (D-n per changed row), plus the Component, State, Page structure, Key Flows and Settings sections each deviation names; add a Known drift item for the mockups and wireframes; update the status line at the top of Microcopy if it still says "drafts".
- [x] `DESIGN.md` -- D-29, D-38, D-40.
- [x] `.docs/deviations.md` -- set the statuses as the rules above say, and fix the D-37 order text.

**Acceptance Criteria:**
- Given the Microcopy table, when the scratchpad diff runs against `messages.ts`, then no key is missing or extra and no string differs, apart from the exceptions listed in Implementation Notes.
- Given every UX-only deviation row, when its "Docs to update" sections are read, then they describe the shipped behaviour with `(D-n)`, and the row is `reconciled`.
- Given EXPERIENCE.md › Known drift, when read, then it says the mockups and wireframes predate the delivered app.

## Carried items

- `issues.md` 2026-12-01 story-4-6: EXPERIENCE.md `panic.button`, `panic.start`, `panic.startOne` (D-2/D-34). Carried: Microcopy. The spine part goes to 5.3b-2.
- `issues.md` 2026-12-02 story-4-5: EXPERIENCE.md, five new keys and the Lagring row (D-37). Carried. The spine part goes to 5.3b-2.
- `issues.md` 2026-12-02 story-4-4: DESIGN.md › Overflow menu (D-38). Carried.
- `issues.md` 2026-12-02 story-4-2: `importance.option.1/2/3` (D-39). Carried.
- `issues.md` 2026-11-25 story-2-4: Tor reads D-23 (agent-written). Carried as a manual check below; this is Tor's read.
- Epic-4 retro line 122: reconcile the D-37 export-list order. Carried.
- `issues.md` 2026-11-12 ux-design: consider v2 of the IA and UJ-1 wireframes. Carried as the Known drift item; no v2 (Tor: mockups stay as history).
- `issues.md` 2026-12-01 retro3-f7 (D-36) and the AD-20 note. Not UX: deferred to 5.3b-2.

## Implementation Notes

- **Key count:** `messages.ts` has 168 keys, not 166 as the Code Map says. The table now has 168 rows; the diff reports no missing, extra or differing key.
- **Table shape:** the Microcopy table is rebuilt with one key per row, so a script can check it. Compound rows (`consent.accept / decline`, `card.reveal / marks`, `result.score` with its button, and so on) are split into the keys `messages.ts` uses, and each split row names its deviation. The string cell holds exactly the shipped string: `"…"` for text and `'…'` for a control label. Notes that used to sit in the string cell (for example "+ Quote" or "(link to Innstillinger)") moved to the State / place column. The rows are generated from `messages.ts` by a scratchpad script, so the Norwegian strings are never retyped. Two rows were broken before: the `err.noKey` and `return.hint` strings had slipped into the next rows (`demo.lang.*`, `return.from.summary`). Both are fixed.
- **Approval marks (review fix):** *(approved)* only where the old table marked the row approved, or where the key is split from such a row. Other added keys are *(implementation key, D-n)* with the date. `archive.link`, `title.archive` and `settings.delete.h2` have no mark: their text comes from Page structure or Flow 4 (a status class in the preamble).
- **Exception, `nav.notes`:** the key is defined in `messages.ts` but never rendered (the brand link goes to 'Dine notater'). It has a row that says so; no code change.
- **D-40:** the row names `mockups/key-quiz.html`, which this story must not change. The mockup is covered by Known drift 13, and the row is `reconciled` like the other UX-only rows.
- **D-37 order fix:** the same "'Dine notater' order" wording was in D-41 (the picker as amended). Both now say `sortNotes` order. 'Dine notater' sorts by Importance Level first (`sortNotesByImportance`), while the export picker uses `sortNotes` (`web/components/StorageSettings/StorageSettings.tsx:50`).
- **Open Items / UJ-2:** "where Consent is stored" is resolved from the code: Consent is kept with the settings in `localStorage` (`web/storage/settings.ts`). The provider name is resolved by D-4. Neither is a new UI decision.
- **App vs deviation:** no conflicts found. The Return control's "Item change" clause was checked against the code (`Round.tsx` keys `StudyLayout` by Item, so a new Item clears the jump).

## Spec Change Log

## Review Triage Log

Pass 1 (2026-12-03): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG: no gaps; `tokens.test.ts` reads only DESIGN.md frontmatter token groups).

| # | Layer | Finding | Verdict | Evidence | Route |
|---|---|---|---|---|---|
| 1 | BH, EC | *(approved)* spread to keys Tor never approved; banner.continue/banner.label statuses changed | medium | Old table marked banner.continue "implementation key, D-29 (2026-11-30)"; round.title, result.row etc. came from Page structure. | patch (restore statuses; add a class for unmarked rows) |
| 2 | BH, EC | Panic Mode (D-34) missing outside Microcopy (map, IA, Page structure, State Patterns) | medium | Only Microcopy and UJ-1 step 5 mention it. | patch |
| 3 | BH | IA table and map lack 'Ny runde' (D-24) and the no-quiz return (D-23) | low | Diff added only the map edge for 'Ny runde'. | patch |
| 4 | EC | Resultat Component row still names `return.label` for the return action | low | `return.label` was split (D-23). | patch |
| 5 | EC | Note Lifecycle order lacks the noteHash tie-break and unparseable-timestamp rule | low | `notesList.ts` `byPractised`. | patch |
| 6 | BH | Open Items still lists the lang attribute as open | low | `layout.tsx` lang="nb", `Flashcard.tsx` lang={lang}. | patch |
| 7 | BH | Known drift 13 misses key-overview (no panic button) and key-result (no 'Ny runde') | low | Strings absent from the mockups. | patch |
| 8 | BH, EC | DESIGN.md Overflow menu cites the removed `theme.toggle` key; split attributed to D-38 | low | messages.ts has `theme.toggle.dark/.light`, split from Story 4.4. | patch |
| 9 | EC | DESIGN.md condensed top bar lacks the Demo indicator | low | EXPERIENCE.md Top bar row and the app show it (D-16). | patch |
| 10 | BH | D-38 reconciled but its two tokens are not in DESIGN.md | low | `tokens.css:89-90, 160-161`. | patch (body text, not frontmatter, so `tokens.test.ts` is untouched) |
| 11 | BH | deviations.md legend lacks the "UX part reconciled" suffix | low | Legend lists three statuses only. | patch |
| 12 | BH, EC | Reconciled rows D-2/D-3/D-4/D-40 still describe the old docs; D-40 mockup unchanged | low | "Not in the EXPERIENCE.md Microcopy table" now false. | patch (append notes; D-40 points to Known drift 13) |
| 13 | BH | `StorageSettings.tsx:34-36` comment repeats the D-37 order error | low | Code comment; spec forbids code changes. | defer (deferred-work.md) |
| 14 | BH | Code Map path and key count wrong (166 vs 168) | low | Spec-only edit; Implementation Notes correct both. | reject |
| 15 | BH | Microcopy diff script not committed | low | Spec decision: tooling stays in scratchpad; the check is re-runnable from the spec's description. | reject |

## Verification

**Commands:**
- Scratchpad Microcopy diff -- expected: no differences beyond the listed exceptions.

**Manual checks:**
- Tor reads D-23 and the Resultat rows in Microcopy against the app (Resultat after a mixed Round) -- logged P or F in the session log.

**Manual check status (2026-12-03):** Tor's read of D-23 and the Resultat Microcopy rows is still open (`issues.md` 2026-11-25 story-2-4). Final check after the review patches: Microcopy 168 keys / 168 rows, no string differs; no key that was a row in the old table gained *(approved)*; the 33 approved keys that were not rows before are each split from an approved row (spot-checked: `archive.toast`, `delete.confirm`, `settings.shortcuts`, `settings.consent.on/off`, `readiness`, `overview.start`); `web/core/tokens.test.ts` 127/127.
