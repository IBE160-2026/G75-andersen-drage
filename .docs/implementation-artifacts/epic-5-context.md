# Epic 5 Context: Ready for delivery

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Make the delivery verifiable by the examiner without guesswork. Epic 5 adds no new features. It measures content quality on the reference notes, verifies accessibility by hand, completes the README and brings the planning documents in line with what was actually built, and logs a fresh-clone run by 2026-12-13. Epic 5 was planned to run after the feature freeze (2026-12-11, through 2026-12-12; moved by Tor 2026-12-09, D-45) and is never cut. It ran from 2026-12-02 to 2026-12-10, before the freeze, and its retrospective is `epic-5-retro-2026-12-10.md`. After the freeze only Epic 5 work and bug fixes are allowed.

## Stories

- Story 5.1: Measure content quality on the reference notes (done)
- Story 5.2: Manual keyboard and accessibility check (done)
- Story 5.3: Complete README and planning documents that match the app (done)
- Story 5.4: Fresh-clone run before delivery (done)

## Requirements & Constraints

**Content quality (measured per reference note, with model, `PROMPT_VERSION` and date recorded):**
- **Concept coverage:** at least 80% of a note's expected Key Concepts are matched by a generated Key Concept that has at least one surviving Flashcard or Quiz Question. A match is the same term or a clear synonym, judged with a documented manual rubric.
- **Grounding:** every Item shown has passed the Quote Check (already covered by automated tests). In addition, at least 90% of a manual spot-check sample, with the sample size stated, must have an answer that follows from the cited Passage. The spot check also judges whether Simpler Explanations avoid jargon.
- **Pass rate:** at least 80% of generated Items pass the Quote Check.
- **If a metric is missed:** tune the prompt first, then try another model. After either change, re-record Fixtures and bump `PROMPT_VERSION`. Thresholds, Normalization and the minimum Quote length are never loosened without a recorded PRD update.
- **Counter-metrics:** more Items is not better, because the 80/20 output cap is intentional. Do not raise the pass rate by looser matching.
- **Checks deferred from model selection:** record the real output tokens and generation time against `MAX_OUTPUT_TOKENS` and the 40 s attempt timeout, and resize the cap or the field lengths if a set does not finish well inside 40 s. Confirm the model supports JSON-schema output; without it a call fails with 502 and is not retried. Do a live run on the injection edge-case note and confirm its marker string is absent from the output.
- **Latency target:** for a note of about 3,000 words, the first Flashcard appears within 60 s. Explain Simpler responds within 15 s.
- **Time saved:** write a qualitative self-test log in `.logs/` comparing preparing a note with the app against preparing it by hand. It has no pass threshold.

**Accessibility:** WCAG 2.1 AA, covering contrast, full keyboard operation, visible focus, labelled controls and text alternatives. Every flow must be usable at 320 CSS px and at 200% zoom without horizontal scroll. Color is never the only cue, and touch targets are at least 44 × 44 px. The automated axe check is supplemented by a documented manual keyboard checklist for UJ-1. Serious failures block delivery.

**README:** it must include:
- prerequisites with versions;
- the one-command start (`docker compose up`);
- the test command;
- configuration (`.env.example`, and an OpenRouter key with a credit limit);
- a screenshot;
- Demo Mode as the default path;
- a folder overview;
- links to the planning docs, `.logs/`, `.docs/qa-log.md`, the tests, the quality rubric and report, and the completed keyboard checklist with its run date;
- what the app does and who it is for;
- team status: delivered solo by Tor; Lasse S. Drage dropped out before the brief. The template's "Medlemmer" section must be updated to match.

The README must also state these limitations: Word equations (OMML) are lost, last write wins across tabs, and deleting browser storage deletes progress.

**Pre-delivery (no later than 2026-12-13):**
- A fresh clone of `main` is run in a clean environment by following only the README. A Demo Mode Round must be completed within 15 minutes of cloning.
- The documented test command passes with no API key, and the latest CI run on `main` is green.
- The PRD, UX, architecture spine and epics are updated to match the delivered app.
- Every dropped or changed feature is listed with its reason in `.docs/deviations.md`. This includes each Should flag left `false` and the `panic.start` key.

**Repository hygiene:** no stray root files. `.gitignore` covers dependencies, build output and `.env`.

## Technical Decisions

- The reference notes and their expected Key Concepts live in `reference-notes/`, which also holds the injection test note under `edge-cases/`. The notes are copied into `web/public/samples/` as Demo samples.
- Quality tooling already exists:
  - `web/scripts/export-passages.ts` turns the notes into passages using the real `extract/` and `core/` code. Python never normalizes text.
  - `proxy/scripts/record_fixtures.py` calls the live model and writes `proxy/fixtures/{noteHash}.json`.
  - `web/scripts/evaluate.ts` reports pass rate, surviving Items and timings per model and note.
- Any prompt change bumps `PROMPT_VERSION`, and the Fixtures are re-recorded in the same commit. Any change to extraction, Normalization, splitting or the schema also re-records the Fixtures. Tests assert that each note's hash matches its Fixture.
- The model is set by `OPENROUTER_MODEL`. Candidates are Haiku 5.5 (the provisional default), gpt-6-luna and Gemini Flash-Lite. OpenRouter is called with ZDR and data collection denied. The Consent text names the provider and model, so it must change if the model changes.
- Should features are gated by flags in `web/features.ts`. A flag left `false` hides that feature's entry point and must be recorded as a deviation.
- Epic 5 produces these artifacts: `.docs/quality/rubric.md`, `.docs/quality/report.md`, `.docs/qa/keyboard-checklist.md`, `.docs/deviations.md`, and logs in `.logs/`.
- Fixes found during verification go in story-scoped PRs on their own branches. Every PR names its story and FR-IDs, has a `bmad-code-review`, and records any AI-code defects in `.docs/qa-log.md`. Open items go in `.logs/lysebo/issues.md`, not GitHub issues (D-46).

## UX & Interaction Patterns

The keyboard checklist covers every UJ-1 step: Consent → upload → Genererer → Notatoversikt → Flashcards → Quiz → Resultat → reference jump and return → next Round. Each step lists the expected focus target and the keys used. The checklist is run in Chromium and Firefox, using only the keyboard, at 320 px width, at 200% zoom and in forced-colors mode. A short NVDA pass covers Consent, a Flashcard, a Quiz answer and Resultat.

The focus rules to verify are:
- **Screen change:** update `document.title` and focus the `h1`.
- **Item change:** focus the new "Kort/Spørsmål x av y" `h2`.
- **Flashcard reveal:** focus moves to the answer.
- **Quiz answer:** focus stays on the chosen option, and feedback is announced through `aria-live`.
- **Reference jump:** focus moves to the Passage. Esc or the return control returns focus to the exact reference.
- **Generation failure:** focus moves to the error message.
- **Dialogs:** focus is trapped and returns to the trigger on close.
- **Skip link:** it is the first Tab stop.
- **Focus ring:** visible on every control.
- **Quote highlight:** perceivable without color (a 2 px ring plus hidden start and end markers).

## Cross-Story Dependencies

- 5.1 relies on the reference notes and expected concepts (Story 1.5), and on the Fixture and model-comparison tooling (Story 1.13). Any prompt or model change in 5.1 re-records Fixtures, so it can affect Demo Mode and the test suite.
- 5.3 (done) links to the outputs of 5.1 and 5.2; the README must point at the completed keyboard checklist with its run date once 5.2 runs it. The planning docs (PRD, EXPERIENCE.md, DESIGN.md, architecture spine, epics) were reconciled with the delivered app in 5.3b, and `.docs/deviations.md` (D-ids) records every change; a 5.2 fix that changes behavior adds a deviation and updates EXPERIENCE.md. The key-screen mockups are kept as design history and predate the app; check against the app and EXPERIENCE.md, not the mockups.
- 5.4 depends on 5.3's README. A rehearsal is due at M2 (2026-12-04), and its README and CI findings must be fixed before the feature freeze. Any fix found in the final run means re-running the affected steps.
