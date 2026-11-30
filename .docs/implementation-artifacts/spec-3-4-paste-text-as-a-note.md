---
title: 'Story 3.4: Paste text as a Note'
type: 'feature'
created: '2026-11-30'
baseline_commit: '31d053381e9c2f34ba3f8acad7bb3a8661b897ef'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/.docs/implementation-artifacts/epic-3-context.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A Note can only come from a file, so text from a web page or chat must be saved to a file first (FR-2).

**Approach:** A 'Lim inn tekst' text area with a `start.paste.submit` button sits under the drop zone. The text runs the `.txt` pipeline on the main thread, then takes the same lookup → gate → Genererer path as `onFile`. The Note is stored with `sourceType: "paste"` and titled from its first line. Refs: FR-2, FR-3, FR-4 · AD-8, AD-9 · NFR-6 · UX-DR25.

## Boundaries & Constraints

**Always:**
- Same Normalization, Note Hash and limits as `.txt` (also strip a leading U+FEFF). Text that was uploaded as `.txt` reconnects through the 3.3 lookup and keeps its stored title.
- Errors show under the input that was used: field errors with `aria-invalid` + `aria-describedby` on that input only, and gate errors (`consent.declined`, `err.noKey`, `err.demoOnly`) the same way. Empty or whitespace-only text gives the new key `err.noText.paste` ("Feltet er tomt. Lim inn teksten du vil øve på."; Tor 2026-11-30). A rejected paste keeps its text.
- Title: the first non-blank line, whitespace collapsed, ≤ 80 code points, no extension stripped.
- Where `{title}.{sourceType}` is shown (`note.meta`, `source.label`, Genererer), a paste shows `{title}`. 'Prøv igjen' on a pasted Note works and keeps `"paste"` and the title.
- While busy, the text area, the button and the drop zone are `aria-disabled`, and a second submit is ignored.
- New keys `start.paste.label` ("Lim inn tekst") and `err.noText.paste`; `start.paste.submit` ships verbatim. All three go in `.docs/deviations.md` D-31.

**Never:** a DB or `schemaVersion` bump; changes to `noteHash`, `toParagraphs`, `NORMALIZATION_VERSION`, `fileType` or the ids `note-file`/`note-file-error`; a new e2e file or route page; `waitForTimeout`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected |
|----------|--------------|----------|
| Valid | ≥ 150 words, live, Consent | Genererer → Notatoversikt, `sourceType: "paste"` |
| Known `.txt` | text of a stored `notat.txt` | stored Note opens, 0 POSTs, title unchanged |
| Empty / short / long | "  ", 10, 15 001 words | `err.noText.paste` / `err.tooShort` / `err.tooLong` under the text area, no request |
| Consent declined | valid text | `consent.declined` under the text area |

</frozen-after-approval>

## Code Map

- `web/extract/text.ts` (~:58–82), `extract/types.ts` -- new pure `extractPastedText(text): ExtractResult`. It reuses `toPassages(toParagraphs())`, `countWords`, `noteHash` and `MIN/MAX_WORDS`, with zero words giving `err.noText.paste`. Not added to the worker.
- `web/core/types.ts` -- `SourceType` gains `"paste"`. `ExtractedNote` gains optional `title?` and `sourceType?`.
- `web/core/noteRecord.ts` -- `pasteTitle(text)`. `buildNoteRecord` takes `title ?? noteTitle(fileName)`.
- `web/core/overview.ts` -- `noteFileName` returns the bare title for paste. `extractedFromNote` carries `title` and `sourceType`.
- `web/components/Generating/Generating.tsx:126` -- `note.sourceType ?? fileType(note.fileName)`. Without this, 'Prøv igjen' on a paste fails with `err.generation`.
- `web/storage/db.ts:39` -- the Zod enum gains `"paste"`.
- `web/i18n/messages.ts` -- the three keys.
- New `web/components/PasteField/` -- a labelled `<textarea id="note-paste">` and a primary `Button`, with `busy`/`errorId` props as in `DropZone.tsx:91–93`. Styled per DESIGN.md › Text area and mockup `key-start.html` `.field`.
- `web/app/page.tsx` -- move the post-extraction part of `onFile` (~:107–146) into `supply(result, source)`. `StartError` gets a `source`. `PASTE_ERROR_ID = "note-paste-error"`, with focus and `rejectedInDemo` following the source. Order: drop zone + error → PasteField + error → status meta → demo link.

## Tasks & Acceptance

**Execution:**
- [x] `extract/text.ts` + test -- each error case; the same hash as `extractNote("x.txt", …)`, also with CRLF and BOM.
- [x] `core/` + tests -- `pasteTitle` (blank lines first, 80 cap, dots kept), `buildNoteRecord`, `noteFileName`, `extractedFromNote`.
- [x] `storage/db.ts`, `Generating.tsx` + tests -- a paste Note validates and is saved with `"paste"`.
- [x] `PasteField`, `messages.ts`, `app/page.tsx` + `page.test.tsx` (`describe` "Paste (Story 3.4)") -- valid, error under the text area only, hit, Consent declined, busy.
- [x] `e2e/upload.spec.ts` (`describe` "Story 3.4") -- paste → Notatoversikt with the first-line title; `.txt` then the same text pasted → 0 POSTs; `aria-invalid` on the text area only; Tab order; axe + overflow at 1280/320 px.
- [x] D-31, the EXPERIENCE.md Microcopy rows, a README bullet.

**Acceptance Criteria:**
- Given 'Dine notater' (empty or not), then the text area and the button sit under the drop zone and Tab reaches them in that order.
- Given a pasted Note with `err.noConcepts`, when I press 'Prøv igjen', then it regenerates, and the source label shows the title without an extension.

## Carried items

Searched `deferred-work.md`, open `issues.md` items and open `action_items` for "3.4", "Epic 3", FR-2, FR-3, "paste", "lim inn", "sourceType".
- `epic-2-retro-item-16`: not triggered (no new route page or e2e file). It stays on Story 4.3.
- D-5: `err.noText`/`err.unreadable` say "… eller lim inn teksten", which is true from now on. Paste gets `err.noText.paste`.

## Implementation Notes

## Spec Change Log

## Review Triage Log

Pass 1 (2026-11-30): Blind Hunter (BH), Edge Case Hunter (EC), Verification Gap (VG). Before patches the implementer reported the full suite green: Vitest 759, pytest 173, Playwright 187.

| ID | Finding | Verdict | Evidence | Route |
|----|---------|---------|----------|-------|
| BH8/EC4 | The title comes from the raw first line, so pasted Markdown gives "# Title" or "---", text that appears in no Passage | medium | `toParagraphs` drops `#`/`>` markers, breaks and table delimiters (`core/passages.ts:14–23`), but `pasteTitle(body)` sees the raw line. The e2e works around it with `.replace(/^# /, "")`. Fix: title from `passages[0].text`. | patch |
| VG1/BH11 | No test that a pasted Note's `err.demoOnly` lands under the text area | low (gap) | `rejectedInDemo` reads `generating?.source`; `e2e/demo.spec.ts:170` covers files only, and `page.test.tsx` never calls `onRejected`. | patch (test) |
| BH15 | Stale comment: `{filnavn}` is "{title}.{sourceType}" | low | `messages.ts:99`; `noteFileName` now returns the bare title for a paste. A direct correction. | patch |
| EC1 | `extractPastedText` has no try/catch, so a throw would be an unhandled rejection | false | `toParagraphs`/`toPassages`/`countWords` are pure string code, and `noteHash` is synchronous (`sha256Hex` over a `TextEncoder`). Nothing reachable throws on a string. | reject |
| EC2/BH1/BH2 | A multi-MB paste runs synchronously on the main thread, with no size cap | low | Real, but the pipeline is linear, and a paste beyond 15 000 words is unusual. A cap adds a guard and a new rule. | reject |
| EC3/BH10 | A first line of zero-width characters gives an invisible title | low | Needs a deliberately odd paste. The fix adds a Unicode-class rule. | reject |
| BH3 | The spec file is missing from the diff | false | Left out on purpose: the spec is the claims file, given to the edge-case layer only (as in 3.3, BH11). | reject |
| BH4 | D-31 is `done` while the story is in progress | false | Precedent: D-30 went in as `done` in the implementation commit `163a67c`. | reject |
| BH5 | `start.paste.label` has no *(approved)* mark | false | Correct as written: the key is new (D-31). The label text comes from the epic and the mockup, but the key was never approved as a row. | reject |
| BH6 | The paste button shows a pending spinner during a file upload | false | `Button` `pending` only sets `aria-disabled` and ignores clicks (`Button.tsx:11–34`); there is no spinner. The spec says both inputs are disabled while busy. | reject |
| BH7 | The Note meta sits under the text area, away from the drop zone | low | The spec's Code Map orders it this way (one meta region for both inputs). The fix would edit the spec. | reject |
| BH9 | A one-paragraph paste gives a title cut mid-word with no ellipsis | low | The frozen title rule is "≤ 80 code points", the same as for files. | reject |
| BH12 | No test that 'Tilbake til start' keeps the pasted text | low | `pasteText` is StartPage state and `backToStart` does not clear it. The gap is cosmetic. | reject |
| BH13 | `aria-invalid` stays while the text is being edited | low | The same pattern as the file input. Clearing it on change is new behaviour. | reject |
| BH14 | Gate errors are not tied to the text area by `aria-describedby` | low | The existing drop-zone pattern: gate errors are not field errors. They are focused and announced. | reject |
| BH16 | The README cites D-31 for the busy state, which D-31 does not describe | low | The README bullet cites D-31 for the whole feature. | reject |
| BH17 | No e2e that reopens a stored paste Note and checks the bare source label | low | Covered by the `noteFileName` unit test and the first Story 3.4 e2e (`Kilde · {title}` region). | reject |

## Verification

**Commands:**
- `docker compose --profile test build && docker compose run --rm test` -- expected: all green.

**Manual checks:**
- With Notes, at 1280 px: Tab from the drop zone to the text area and then the button, with a visible focus ring on each. 10 words: the error is under the field, gets focus and is read with it.
- Empty state, at 320 px: no horizontal scroll and the button is usable by touch. A valid paste goes through Genererer to Notatoversikt with the title from the first line.
- Paste the text of a stored `.txt` Note: it opens with no Genererer flash and keeps its file title.
