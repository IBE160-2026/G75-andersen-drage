# QA log: defects in AI-generated code

This log answers DR-8: every defect found in AI-generated code, with what was wrong, how it was found and how it was fixed. The app was built with AI coding agents. Each story and fix spec records the code review of its PR in a "Review Triage Log", with findings from three review layers: Blind Hunter, Edge Case Hunter and Verification Gap.

A **defect** is a triage row routed to `patch`: the change under review caused it, and it was fixed in the same PR unless the row says otherwise (7 were not fully fixed; see "Edge cases" below). Defects found outside code review (the fresh-clone rehearsal and three fix PRs without a spec) are listed in their own section. Rows routed `defer`, `reject` or judged `false` are not defects here; deferred items are tracked in [deferred-work.md](implementation-artifacts/deferred-work.md).

## Summary

| Severity | Code review | Outside code review | Total |
|---|---|---|---|
| High | 1 | 0 | 1 |
| Medium | 62 | 1 | 63 |
| Low | 174 | 4 | 178 |
| Not rated | 0 | 3 | 3 |
| **Total** | **237** | **8** | **245** |

The 237 code-review defects come from 37 specs, one PR each (37 PRs). Of these, 7 were not fully fixed in their PR (see "Edge cases"). Outside code review, the fresh-clone rehearsal found 5 README defects (1 medium, 4 low) in PR [#34](https://github.com/IBE160-2026/G75-andersen-drage/pull/34), and three fix PRs without a spec ([#7](https://github.com/IBE160-2026/G75-andersen-drage/pull/7), [#65](https://github.com/IBE160-2026/G75-andersen-drage/pull/65), [#68](https://github.com/IBE160-2026/G75-andersen-drage/pull/68)) fixed one defect each; those three carry no severity rating. That makes 41 PRs in all. 9 specs logged no findings.

## Defects (high and medium)

One row per defect. "Found by" is the review layer named in the triage row. "Fix" quotes the triage row or the spec's Implementation Notes; "Patched in the PR" means the row records the route but not the change.

### Epic 1: From Note to verified Study Set

| Spec | PR | Row | Severity | What was wrong | Found by | Fix |
|---|---|---|---|---|---|---|
| [Story 1.1](implementation-artifacts/spec-1-1-one-command-start.md#review-triage-log) | [#1](https://github.com/IBE160-2026/G75-andersen-drage/pull/1) | 8 | high | `scripts/test.sh` was checked out with CRLF line endings on Windows (`core.autocrlf=true`), so bash fails on `\r`; the examiner may clone on Windows | Edge Case Hunter | `.gitattributes` sets `*.sh eol=lf` |
| [Story 1.1](implementation-artifacts/spec-1-1-one-command-start.md#review-triage-log) | [#1](https://github.com/IBE160-2026/G75-andersen-drage/pull/1) | 1 | medium | The no-echo test hit an unknown route, so neither error handler ever ran | Verification Gap, Blind Hunter, Edge Case Hunter | Throwaway routes assert 400/500 `{code}` with no marker in the body or the log |
| [Story 1.1](implementation-artifacts/spec-1-1-one-command-start.md#review-triage-log) | [#1](https://github.com/IBE160-2026/G75-andersen-drage/pull/1) | 3 | medium | The test command failed with a real key in `.env`: the e2e test hard-asserted `keyConfigured:false` | Blind Hunter, Edge Case Hunter, Verification Gap | The e2e test asserts a boolean |
| [Story 1.1](implementation-artifacts/spec-1-1-one-command-start.md#review-triage-log) | [#1](https://github.com/IBE160-2026/G75-andersen-drage/pull/1) | 5 | medium | The `test` service waited for `web` to start, not to be ready (no healthcheck, Playwright `retries: 0`) | Blind Hunter, Edge Case Hunter, Verification Gap | Healthcheck on `web` and `service_healthy` |
| [Story 1.1](implementation-artifacts/spec-1-1-one-command-start.md#review-triage-log) | [#1](https://github.com/IBE160-2026/G75-andersen-drage/pull/1) | 6 | medium | Unhandled exceptions skipped the request log line and reached uvicorn's traceback logger | Blind Hunter, Edge Case Hunter | The middleware catches, logs and returns `{code}` |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | E1 | medium | 'Mer' › 'Innstillinger' while on `/innstillinger` dropped focus to `body` | Edge Case Hunter | Patched in the PR |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | B6 | medium | The token test never checked that the `var(--…)` names in use exist, so a typo would fall back silently | Blind Hunter | Patched in the PR |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | B7, V1 | medium | The hex-colour guard skipped `global.css` and other non-module CSS | Blind Hunter, Verification Gap | Patched in the PR |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | B8a, E6, E7, E8 | medium | The hard-coded-text guard missed JSX expression literals, some ARIA attributes and `label`, and used `in` (accepting prototype keys) | Blind Hunter, Edge Case Hunter | Patched in the PR |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | B9 | medium | `ErrorMessage` and `EmptyState` had no tests (`role="alert"`, `err.prefix` and slots unasserted) | Blind Hunter | Patched in the PR |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | V2 | medium | No test that 'Mer' is not refocused after choosing 'Innstillinger'; removing `preventDefault` would pass | Verification Gap | Patched in the PR |
| [Story 1.3](implementation-artifacts/spec-1-3-consent-gate.md#review-triage-log) | [#3](https://github.com/IBE160-2026/G75-andersen-drage/pull/3) | B1, V1, E1 | medium | `Screen`'s early return on an open dialog also skipped the first-Tab-to-skip-link handler, so after the gate Tab skipped the skip link | Blind Hunter, Verification Gap, Edge Case Hunter | Patched in the PR, with an e2e test |
| [Story 1.3](implementation-artifacts/spec-1-3-consent-gate.md#review-triage-log) | [#3](https://github.com/IBE160-2026/G75-andersen-drage/pull/3) | B13 | medium | The "exactly one primary action" test did not check the button variant | Blind Hunter | Patched in the PR |
| [Story 1.4](implementation-artifacts/spec-1-4-upload-text-note.md#review-triage-log) | [#4](https://github.com/IBE160-2026/G75-andersen-drage/pull/4) | BH8, EC3, EC4, EC5 | medium | Markdown structure outside the rule list leaked into Passages (`---`/`***`/`===` lines, `- - -`, closing `##`, word-less Passages counted) | Blind Hunter, Edge Case Hunter | Closing `#`s of a heading are stripped; thematic breaks and setext underlines end the paragraph and are dropped; Passages with no letter or digit are dropped (Implementation Notes) |
| [Story 1.4](implementation-artifacts/spec-1-4-upload-text-note.md#review-triage-log) | [#4](https://github.com/IBE160-2026/G75-andersen-drage/pull/4) | BH3 | medium | A file dropped outside the drop zone opened in the browser and navigated away from the app | Blind Hunter | The drop zone blocks the browser's default for file drags anywhere on the window (Implementation Notes) |
| [Story 1.4](implementation-artifacts/spec-1-4-upload-text-note.md#review-triage-log) | [#4](https://github.com/IBE160-2026/G75-andersen-drage/pull/4) | VG1, BH11 | medium | The busy guard (input and drops ignored while processing, `aria-disabled`) was untested | Verification Gap, Blind Hunter | Patched in the PR |
| [Story 1.5](implementation-artifacts/spec-1-5-upload-docx-pdf.md#review-triage-log) | [#5](https://github.com/IBE160-2026/G75-andersen-drage/pull/5) | EC10, BH11 | medium | The DOCX and PDF parsers shipped in the main bundle and loaded for `.txt`/`.md` | Edge Case Hunter, Blind Hunter | `fileType` and the types moved to parser-free `web/extract/types.ts`; `text.ts` loads `./docx` and `./pdf` with `import()` (Implementation Notes) |
| [Story 1.5](implementation-artifacts/spec-1-5-upload-docx-pdf.md#review-triage-log) | [#5](https://github.com/IBE160-2026/G75-andersen-drage/pull/5) | EC1 | medium | Sheared (synthetic italic) PDF text was dropped as rotated, so oblique words vanished from Passages | Edge Case Hunter | Patched in the PR: only a rotated baseline counts as rotated |
| [Story 1.5](implementation-artifacts/spec-1-5-upload-docx-pdf.md#review-triage-log) | [#5](https://github.com/IBE160-2026/G75-andersen-drage/pull/5) | VG1, BH9 | medium | The "at least half the pages" threshold was untested | Verification Gap, Blind Hunter | Patched in the PR |
| [Story 1.6](implementation-artifacts/spec-1-6-proxy-study-set.md#review-triage-log) | [#6](https://github.com/IBE160-2026/G75-andersen-drage/pull/6) | BH1 | medium | `&`/`<`/`>` escapes could leak into Quotes, because `system.md` never said the `text` values are JSON strings to decode | Blind Hunter | One sentence added to the prompt |
| [Story 1.6](implementation-artifacts/spec-1-6-proxy-study-set.md#review-triage-log) | [#6](https://github.com/IBE160-2026/G75-andersen-drage/pull/6) | VG1, BH13 | medium | No route-level 504 test; a route that ignored `result.status` stayed green | Verification Gap, Blind Hunter | Patched in the PR |
| [Story 1.7](implementation-artifacts/spec-1-7-proxy-guards.md#review-triage-log) | [#8](https://github.com/IBE160-2026/G75-andersen-drage/pull/8) | 1 | medium | Deeply nested JSON raised `RecursionError` in `is_counted`, giving an uncounted 500 | Edge Case Hunter | The error is caught and the request counted; `test_deeply_nested_json_counts` |
| [Story 1.8](implementation-artifacts/spec-1-8-verify-study-set.md#review-triage-log) | [#9](https://github.com/IBE160-2026/G75-andersen-drage/pull/9) | 3 | medium | ID stability was untested for `.qq{n}` and `sp{n}` | Verification Gap, Blind Hunter | Two tests |
| [Story 1.8](implementation-artifacts/spec-1-8-verify-study-set.md#review-triage-log) | [#9](https://github.com/IBE160-2026/G75-andersen-drage/pull/9) | 4 | medium | The stored normalized Quote was untested for Quiz Questions and Simpler entries | Verification Gap | Test added |
| [Story 1.8](implementation-artifacts/spec-1-8-verify-study-set.md#review-triage-log) | [#9](https://github.com/IBE160-2026/G75-andersen-drage/pull/9) | 5 | medium | `covered` was untested for a quiz-only concept | Verification Gap | Test added |
| [Story 1.9](implementation-artifacts/spec-1-9-generate-study-set.md#review-triage-log) | [#10](https://github.com/IBE160-2026/G75-andersen-drage/pull/10) | 1 | medium | Start used the `status` captured before `await extractInWorker`, so a file dropped before `/api/status` answered got a false `err.noKey` | Blind Hunter, Edge Case Hunter | Status read from a ref after extraction |
| [Story 1.9](implementation-artifacts/spec-1-9-generate-study-set.md#review-triage-log) | [#10](https://github.com/IBE160-2026/G75-andersen-drage/pull/10) | 17 | medium | Aborting the request on leaving Genererer was untested | Verification Gap, Blind Hunter | e2e test navigates to Innstillinger while the POST is held |
| [Story 1.9](implementation-artifacts/spec-1-9-generate-study-set.md#review-triage-log) | [#10](https://github.com/IBE160-2026/G75-andersen-drage/pull/10) | 18 | medium | The time-based status steps and progress were untested | Verification Gap, Blind Hunter | e2e test with `page.clock` |
| [Story 1.9](implementation-artifacts/spec-1-9-generate-study-set.md#review-triage-log) | [#10](https://github.com/IBE160-2026/G75-andersen-drage/pull/10) | 19 | medium | Clearing the inline `consent.declined` after accepting was untested | Verification Gap | The gate e2e test is extended |
| [Story 1.10](implementation-artifacts/spec-1-10-generation-errors-retry-and-interrupted-generation.md#review-triage-log) | [#11](https://github.com/IBE160-2026/G75-andersen-drage/pull/11) | 2 | medium | Focus fell to `body` after 'Prøv igjen', because the button unmounts | Blind Hunter | Focus the `h1` when a retry starts; an e2e test asserts it |
| [Story 1.10](implementation-artifacts/spec-1-10-generation-errors-retry-and-interrupted-generation.md#review-triage-log) | [#11](https://github.com/IBE160-2026/G75-andersen-drage/pull/11) | 5 | medium | `canRetry` and the `consent.declined` view were untested | Blind Hunter, Verification Gap | Unit test of `canRetry` for all four codes (the other-tab e2e test was not added) |
| [Story 1.10](implementation-artifacts/spec-1-10-generation-errors-retry-and-interrupted-generation.md#review-triage-log) | [#11](https://github.com/IBE160-2026/G75-andersen-drage/pull/11) | 14 | medium | No test for failure → retry → failure → retry | Verification Gap | e2e test with 502, 502, valid: 3 POSTs and the error refocused |
| [Story 1.11](implementation-artifacts/spec-1-11-notatoversikt-summary-concepts-source-panel.md#review-triage-log) | [#12](https://github.com/IBE160-2026/G75-andersen-drage/pull/12) | 11 | medium | No test that the session clears on leaving Notatoversikt | Blind Hunter, Verification Gap | e2e test via 'Innstillinger' asserts no title in the banner and no aside |
| [Story 1.12](implementation-artifacts/spec-1-12-reference-jump.md#review-triage-log) | [#13](https://github.com/IBE160-2026/G75-andersen-drage/pull/13) | 1 | medium | No render test for `HighlightedText`: text around the Quote and the not-found fallback were unchecked | Verification Gap, Blind Hunter | `ReferenceJump.test.tsx` checks the full order and the plain-text fallback |
| [Story 1.13](implementation-artifacts/spec-1-13-record-fixtures-compare-models.md#review-triage-log) | [#14](https://github.com/IBE160-2026/G75-andersen-drage/pull/14) | 1 | medium | Vacuous-pass guards in `fixtures.test.ts` and `test_fixtures.py` stayed green if the Fixtures or `passages.json` were deleted | Blind Hunter, Verification Gap | Early returns removed and a non-empty assertion added |
| [Story 1.13](implementation-artifacts/spec-1-13-record-fixtures-compare-models.md#review-triage-log) | [#14](https://github.com/IBE160-2026/G75-andersen-drage/pull/14) | 2 | medium | No test checked the committed Fixtures against the browser Quote Check; `rules.py` alone accepts a set that ends in `err.tooFewItems` | Blind Hunter, Verification Gap | Vitest compares each Fixture with its recording and asserts `verifyStudySet(...).ok` |
| [Story 1.14](implementation-artifacts/spec-1-14-demo-mode.md#review-triage-log) | [#15](https://github.com/IBE160-2026/G75-andersen-drage/pull/15) | 1 | medium | The Demovelger error views (manifest failure, sample fetch failure) were untested where they render | Verification Gap | Two `page.route` tests in `e2e/demo.spec.ts` |
| [Story 1.14](implementation-artifacts/spec-1-14-demo-mode.md#review-triage-log) | [#15](https://github.com/IBE160-2026/G75-andersen-drage/pull/15) | 2 | medium | 'Prøv igjen' on a `demo:` Note was untested | Verification Gap, Blind Hunter | Demo variant of the `err.noConcepts` test in `e2e/notat.spec.ts` |

### Epic 2: Practise in Rounds

| Spec | PR | Row | Severity | What was wrong | Found by | Fix |
|---|---|---|---|---|---|---|
| [Story 2.1](implementation-artifacts/spec-2-1-start-a-round-from-notatoversikt.md#review-triage-log) | [#23](https://github.com/IBE160-2026/G75-andersen-drage/pull/23) | EC1/BH1 | medium | The Round page rendered `abandoned` and `complete` Rounds as live, so browser Back could show an abandoned Round | Edge Case Hunter, Blind Hunter | A non-active Round shows `note.missing` |
| [Story 2.1](implementation-artifacts/spec-2-1-start-a-round-from-notatoversikt.md#review-triage-log) | [#23](https://github.com/IBE160-2026/G75-andersen-drage/pull/23) | BH10/VG2 | medium | The `itemsResolve` false branch and the `roundFlashcards` order were never tested | Blind Hunter, Verification Gap | `Round.test.ts` |
| [Story 2.1](implementation-artifacts/spec-2-1-start-a-round-from-notatoversikt.md#review-triage-log) | [#23](https://github.com/IBE160-2026/G75-andersen-drage/pull/23) | VG1 | medium | No test that a Round under another Note's URL shows `note.missing` | Verification Gap | e2e step added |
| [Story 2.1](implementation-artifacts/spec-2-1-start-a-round-from-notatoversikt.md#review-triage-log) | [#23](https://github.com/IBE160-2026/G75-andersen-drage/pull/23) | VG3 | medium | The `Screen` effect rerunning only on a text change was untested | Verification Gap | Patch attempted; it needs a DOM test environment, so Tor deferred it on 2026-11-25 in `deferred-work.md` |
| [fix-regenerate-keeps-user-fields](implementation-artifacts/spec-fix-regenerate-keeps-user-fields.md#review-triage-log) | [#24](https://github.com/IBE160-2026/G75-andersen-drage/pull/24) | VG1/BH7 | medium | Pruning progress with an unchanged cache key was untested | Verification Gap, Blind Hunter | Patched in the PR |
| [Story 2.2](implementation-artifacts/spec-2-2-review-flashcards-and-mark-them.md#review-triage-log) | [#26](https://github.com/IBE160-2026/G75-andersen-drage/pull/26) | EC1/BH4 | medium | The Item-focus effect used a first-run flag; Strict Mode runs it twice, so the `h2` stole focus from the `h1` on mount in dev | Edge Case Hunter, Blind Hunter | Compare with the last `answered` in a ref; Strict Mode test in `RoundScreen.test.tsx` |
| [Story 2.2](implementation-artifacts/spec-2-2-review-flashcards-and-mark-them.md#review-triage-log) | [#26](https://github.com/IBE160-2026/G75-andersen-drage/pull/26) | VG1 | medium | The per-Item reset (`key={itemId}`) was unverified: the return control could linger on the next card | Verification Gap | e2e test asserts no "Viser P1 fra kort 1" and no mark on card 2 |
| [Story 2.3](implementation-artifacts/spec-2-3-answer-quiz-questions.md#review-triage-log) | [#28](https://github.com/IBE160-2026/G75-andersen-drage/pull/28) | BH5 | medium | After the live line, nothing persistent said which option was chosen or correct (✓/✗ are `aria-hidden`) | Blind Hunter | Patched in the PR |
| [Story 2.4](implementation-artifacts/spec-2-4-resultat-with-score-and-sources.md#review-triage-log) | [#29](https://github.com/IBE160-2026/G75-andersen-drage/pull/29) | BH1/VG1 | medium | 'Se resultatet' pushed Resultat over the Round URL, so browser Back seemed dead; no e2e test for Back | Blind Hunter, Verification Gap | Patched in the PR |
| [Story 2.5](implementation-artifacts/spec-2-5-next-round-targets-weak-spots.md#review-triage-log) | [#31](https://github.com/IBE160-2026/G75-andersen-drage/pull/31) | BH2 | medium | D-24 said EXPERIENCE.md Microcopy was updated, but the diff left it unchanged | Blind Hunter | Direct one-row edit |

### Epic 3: Come back and go deeper

| Spec | PR | Row | Severity | What was wrong | Found by | Fix |
|---|---|---|---|---|---|---|
| [Story 3.3](implementation-artifacts/spec-3-3-recognize-a-known-note-and-reuse-the-cache.md#review-triage-log) | [#42](https://github.com/IBE160-2026/G75-andersen-drage/pull/42) | EC1/BH1/BH2/VG1 | medium | Live mode without Consent now awaited `waitForStatus()`, so with the Proxy down `consent.declined` waited about 17 s | Edge Case Hunter, Blind Hunter, Verification Gap | Wait only when Consent is accepted; otherwise use the status already answered |
| [Story 3.4](implementation-artifacts/spec-3-4-paste-text-as-a-note.md#review-triage-log) | [#43](https://github.com/IBE160-2026/G75-andersen-drage/pull/43) | BH8/EC4 | medium | The title came from the raw first line, so pasted Markdown gave "# Title" or "---" | Blind Hunter, Edge Case Hunter | Title taken from `passages[0].text` |
| [Story 3.6](implementation-artifacts/spec-3-6-explain-simpler.md#review-triage-log) | [#45](https://github.com/IBE160-2026/G75-andersen-drage/pull/45) | VG1/BH5 | medium | No test tied the committed `simpler-items.json` and Fixture `simpler` keys to today's `verifyStudySet` IDs | Verification Gap, Blind Hunter | Patched in the PR |
| [Story 3.7](implementation-artifacts/spec-3-7-robust-storage.md#review-triage-log) | [#44](https://github.com/IBE160-2026/G75-andersen-drage/pull/44) | VG1/BH4 | medium | The quota branch via `tx.error` (how browsers report quota at commit) was untested | Verification Gap, Blind Hunter | New test throws `AbortError` with the quota error on the transaction |
| [Story 3.7](implementation-artifacts/spec-3-7-robust-storage.md#review-triage-log) | [#44](https://github.com/IBE160-2026/G75-andersen-drage/pull/44) | EC2 | medium | Regenerating over an invalid stored Note kept its invalid old rows, so the next sweep reset the fresh Note | Edge Case Hunter | `saveGeneratedNote` deletes the Note's other sets, progress rows and Rounds in the same transaction |
| [Story 3.7](implementation-artifacts/spec-3-7-robust-storage.md#review-triage-log) | [#44](https://github.com/IBE160-2026/G75-andersen-drage/pull/44) | BH8/EC8 | medium | `putRaw` opened `torsa` without `onupgradeneeded`, so it could create an empty database before the app did | Blind Hunter, Edge Case Hunter | Upgrade handler copied from `seedNoteRecords` |

### Epic 4: Should extras

| Spec | PR | Row | Severity | What was wrong | Found by | Fix |
|---|---|---|---|---|---|---|
| [Story 4.2](implementation-artifacts/spec-4-2-importance-level-on-notes.md#review-triage-log) | [#61](https://github.com/IBE160-2026/G75-andersen-drage/pull/61) | 1 | medium | The refocus effect was never exercised: both tests moved the Note up, so React never moved the focused row | Verification Gap | Unit and e2e tests with a down-move |
| [Story 4.2](implementation-artifacts/spec-4-2-importance-level-on-notes.md#review-triage-log) | [#61](https://github.com/IBE160-2026/G75-andersen-drage/pull/61) | 2 | medium | `changeImportance` built `next` from the `stored` it saw before the await, so an archive during the write reappeared | Blind Hunter, Edge Case Hunter, Verification Gap | Pure `setStored(prev => …)`, place from `storedRef` |
| [fix-retro4-item-23-cross-story-fixes](implementation-artifacts/spec-fix-retro4-item-23-cross-story-fixes.md#review-triage-log) | [#67](https://github.com/IBE160-2026/G75-andersen-drage/pull/67) | VG1 | medium | The "no announcement for a gone row" test passed without the `place === 0` guard | Verification Gap | Patched in the PR |
| [fix-retro4-item-23-cross-story-fixes](implementation-artifacts/spec-fix-retro4-item-23-cross-story-fixes.md#review-triage-log) | [#67](https://github.com/IBE160-2026/G75-andersen-drage/pull/67) | ECH1 | medium | `withCopy` spread `QQ1_COPY` shallowly, so one case mutated the shared array and later cases failed for the wrong reason | Edge Case Hunter | Patched in the PR |

### Epic 5: Ready for delivery

| Spec | PR | Row | Severity | What was wrong | Found by | Fix |
|---|---|---|---|---|---|---|
| [Story 5.1](implementation-artifacts/spec-5-1-measure-content-quality-on-the-reference-notes.md#review-triage-log) | [#70](https://github.com/IBE160-2026/G75-andersen-drage/pull/70) | 1 | medium | `reasoningTokens` was only ever asserted as 0 | Verification Gap | Tests for both sources |
| [Story 5.1](implementation-artifacts/spec-5-1-measure-content-quality-on-the-reference-notes.md#review-triage-log) | [#70](https://github.com/IBE160-2026/G75-andersen-drage/pull/70) | 2 | medium | Probe SM-1 counted concepts that survive `rules.py`, which keeps concepts with no Items | Blind Hunter | Counts stored; caveat in the report and rubric; probe not re-run |
| [Story 5.3 (README)](implementation-artifacts/spec-5-3-complete-readme.md#review-triage-log) | [#71](https://github.com/IBE160-2026/G75-andersen-drage/pull/71) | 1 | medium | "Dokumentasjon" in the README had no link to the product brief | Blind Hunter | Patched in the PR |
| [Story 5.3 (README)](implementation-artifacts/spec-5-3-complete-readme.md#review-triage-log) | [#71](https://github.com/IBE160-2026/G75-andersen-drage/pull/71) | 2 | medium | The README linked the planning documents as if they matched the app | Blind Hunter | One-line caveat pointing to `deviations.md` |
| [Story 5.3 (README)](implementation-artifacts/spec-5-3-complete-readme.md#review-triage-log) | [#71](https://github.com/IBE160-2026/G75-andersen-drage/pull/71) | 8 | medium | Sprint status had one 5.3 key, so marking it `done` would hide 5.3b and the QA log | Blind Hunter | The 5.3 key stays `in-progress` until 5.3b and the QA log land |

## Low-severity defects per spec

Low-severity patches are counted here, not listed. The link opens the spec's triage log.

| Spec | PR | Low defects |
|---|---|---|
| [Story 1.1](implementation-artifacts/spec-1-1-one-command-start.md#review-triage-log) | [#1](https://github.com/IBE160-2026/G75-andersen-drage/pull/1) | 8 |
| [Story 1.2](implementation-artifacts/spec-1-2-norwegian-app-shell.md#review-triage-log) | [#2](https://github.com/IBE160-2026/G75-andersen-drage/pull/2) | 1 |
| [Story 1.3](implementation-artifacts/spec-1-3-consent-gate.md#review-triage-log) | [#3](https://github.com/IBE160-2026/G75-andersen-drage/pull/3) | 4 |
| [Story 1.4](implementation-artifacts/spec-1-4-upload-text-note.md#review-triage-log) | [#4](https://github.com/IBE160-2026/G75-andersen-drage/pull/4) | 6 |
| [Story 1.5](implementation-artifacts/spec-1-5-upload-docx-pdf.md#review-triage-log) | [#5](https://github.com/IBE160-2026/G75-andersen-drage/pull/5) | 6 |
| [Story 1.6](implementation-artifacts/spec-1-6-proxy-study-set.md#review-triage-log) | [#6](https://github.com/IBE160-2026/G75-andersen-drage/pull/6) | 7 |
| [Story 1.7](implementation-artifacts/spec-1-7-proxy-guards.md#review-triage-log) | [#8](https://github.com/IBE160-2026/G75-andersen-drage/pull/8) | 4 |
| [Story 1.8](implementation-artifacts/spec-1-8-verify-study-set.md#review-triage-log) | [#9](https://github.com/IBE160-2026/G75-andersen-drage/pull/9) | 4 |
| [Story 1.9](implementation-artifacts/spec-1-9-generate-study-set.md#review-triage-log) | [#10](https://github.com/IBE160-2026/G75-andersen-drage/pull/10) | 4 |
| [Story 1.10](implementation-artifacts/spec-1-10-generation-errors-retry-and-interrupted-generation.md#review-triage-log) | [#11](https://github.com/IBE160-2026/G75-andersen-drage/pull/11) | 3 |
| [Story 1.11](implementation-artifacts/spec-1-11-notatoversikt-summary-concepts-source-panel.md#review-triage-log) | [#12](https://github.com/IBE160-2026/G75-andersen-drage/pull/12) | 7 |
| [Story 1.12](implementation-artifacts/spec-1-12-reference-jump.md#review-triage-log) | [#13](https://github.com/IBE160-2026/G75-andersen-drage/pull/13) | 2 |
| [Story 1.13](implementation-artifacts/spec-1-13-record-fixtures-compare-models.md#review-triage-log) | [#14](https://github.com/IBE160-2026/G75-andersen-drage/pull/14) | 4 |
| [Story 1.14](implementation-artifacts/spec-1-14-demo-mode.md#review-triage-log) | [#15](https://github.com/IBE160-2026/G75-andersen-drage/pull/15) | 4 |
| [Story 2.1](implementation-artifacts/spec-2-1-start-a-round-from-notatoversikt.md#review-triage-log) | [#23](https://github.com/IBE160-2026/G75-andersen-drage/pull/23) | 5 |
| [fix-regenerate-keeps-user-fields](implementation-artifacts/spec-fix-regenerate-keeps-user-fields.md#review-triage-log) | [#24](https://github.com/IBE160-2026/G75-andersen-drage/pull/24) | 9 |
| [Story 2.2](implementation-artifacts/spec-2-2-review-flashcards-and-mark-them.md#review-triage-log) | [#26](https://github.com/IBE160-2026/G75-andersen-drage/pull/26) | 5 |
| [Story 2.3](implementation-artifacts/spec-2-3-answer-quiz-questions.md#review-triage-log) | [#28](https://github.com/IBE160-2026/G75-andersen-drage/pull/28) | 5 |
| [Story 2.4](implementation-artifacts/spec-2-4-resultat-with-score-and-sources.md#review-triage-log) | [#29](https://github.com/IBE160-2026/G75-andersen-drage/pull/29) | 3 |
| [Story 2.5](implementation-artifacts/spec-2-5-next-round-targets-weak-spots.md#review-triage-log) | [#31](https://github.com/IBE160-2026/G75-andersen-drage/pull/31) | 7 |
| [Story 3.1](implementation-artifacts/spec-3-1-dine-notater-start-screen.md#review-triage-log) | [#39](https://github.com/IBE160-2026/G75-andersen-drage/pull/39) | 4 |
| [Story 3.2](implementation-artifacts/spec-3-2-readiness-score-and-gap-note.md#review-triage-log) | [#40](https://github.com/IBE160-2026/G75-andersen-drage/pull/40) | 6 |
| [Story 3.3](implementation-artifacts/spec-3-3-recognize-a-known-note-and-reuse-the-cache.md#review-triage-log) | [#42](https://github.com/IBE160-2026/G75-andersen-drage/pull/42) | 1 |
| [Story 3.4](implementation-artifacts/spec-3-4-paste-text-as-a-note.md#review-triage-log) | [#43](https://github.com/IBE160-2026/G75-andersen-drage/pull/43) | 2 |
| [Story 3.5](implementation-artifacts/spec-3-5-survive-an-interrupted-round.md#review-triage-log) | [#41](https://github.com/IBE160-2026/G75-andersen-drage/pull/41) | 3 |
| [Story 3.6](implementation-artifacts/spec-3-6-explain-simpler.md#review-triage-log) | [#45](https://github.com/IBE160-2026/G75-andersen-drage/pull/45) | 3 |
| [Story 3.7](implementation-artifacts/spec-3-7-robust-storage.md#review-triage-log) | [#44](https://github.com/IBE160-2026/G75-andersen-drage/pull/44) | 6 |
| [fix-retro3-item-19-small-fixes](implementation-artifacts/spec-fix-retro3-item-19-small-fixes.md#review-triage-log) | [#48](https://github.com/IBE160-2026/G75-andersen-drage/pull/48) | 4 |
| [Story 4.1](implementation-artifacts/spec-4-1-keyboard-shortcuts-for-flashcards-and-quiz.md#review-triage-log) | [#63](https://github.com/IBE160-2026/G75-andersen-drage/pull/63) | 6 |
| [Story 4.2](implementation-artifacts/spec-4-2-importance-level-on-notes.md#review-triage-log) | [#61](https://github.com/IBE160-2026/G75-andersen-drage/pull/61) | 2 |
| [Story 4.3](implementation-artifacts/spec-4-3-arkiv-archive-restore-and-permanent-delete.md#review-triage-log) | [#60](https://github.com/IBE160-2026/G75-andersen-drage/pull/60) | 5 |
| [Story 4.4](implementation-artifacts/spec-4-4-kveldsmodus-dark-mode.md#review-triage-log) | [#59](https://github.com/IBE160-2026/G75-andersen-drage/pull/59) | 4 |
| [Story 4.5](implementation-artifacts/spec-4-5-export-and-import-progress.md#review-triage-log) | [#58](https://github.com/IBE160-2026/G75-andersen-drage/pull/58) | 2 |
| [Story 4.6](implementation-artifacts/spec-4-6-panic-mode-eksamen-om-en-time.md#review-triage-log) | [#52](https://github.com/IBE160-2026/G75-andersen-drage/pull/52) | 3 |
| [fix-retro4-item-23-cross-story-fixes](implementation-artifacts/spec-fix-retro4-item-23-cross-story-fixes.md#review-triage-log) | [#67](https://github.com/IBE160-2026/G75-andersen-drage/pull/67) | 10 |
| [Story 5.1](implementation-artifacts/spec-5-1-measure-content-quality-on-the-reference-notes.md#review-triage-log) | [#70](https://github.com/IBE160-2026/G75-andersen-drage/pull/70) | 10 |
| [Story 5.3 (README)](implementation-artifacts/spec-5-3-complete-readme.md#review-triage-log) | [#71](https://github.com/IBE160-2026/G75-andersen-drage/pull/71) | 5 |
| **Total** | | **174** |

## Found outside code review

The [fresh-clone rehearsal](qa/fresh-clone-rehearsal-2026-11-28.md) on 2026-11-28 (PR [#34](https://github.com/IBE160-2026/G75-andersen-drage/pull/34)) followed the README from a fresh clone and found five README defects. All were fixed in that PR and the affected steps re-run.

| # | What was wrong | Severity | Found by | Fix |
|---|---|---|---|---|
| R1 | No clone step or repository URL; "Forutsetninger" listed only Docker | low | manual (rehearsal) | "Kom i gang" step 1: Git clone with URL, or Code › Download ZIP; "Forutsetninger" says Git is optional |
| R2 | No quick-start for the Demo Round: the path was only in "Demomodus", after the dense "App-skallet" section | medium | manual (rehearsal) | "Kom i gang" right under "Forutsetninger", 6 numbered steps from clone to Resultat |
| R3 | No note that the first `docker compose up` builds the images and takes a few minutes | low | manual (rehearsal) | "Kom i gang" step 2 |
| R4 | No note that port 3000 must be free | low | manual (rehearsal) | "Kom i gang" step 2 |
| R5 | "Forutsetninger" said "Ingenting annet trengs", but cloning needs Git (found while fixing R1) | low | manual (rehearsal) | Git optional, ZIP download as the alternative |

Three fix PRs corrected defects in AI-generated code without a spec or triage log. The rows are taken from their PR descriptions; none was given a severity.

| PR | What was wrong | Found by | Fix |
|---|---|---|---|
| [#7](https://github.com/IBE160-2026/G75-andersen-drage/pull/7) | The Passage-text line in `proxy/app/prompts/system.md` had lost the JSON escapes for `<`, `>` and `&`, so the model was not told to decode the escapes `render_passages` writes before writing `quote`. This affects the Quote Check (Story 1.8) | Not stated in the PR | `system.md` names the three escapes again (commit 6251765), `PROMPT_VERSION` 1 → 2, and a new test `test_system_prompt_names_the_escapes_render_passages_uses` fails if the prompt does not name exactly those escapes |
| [#65](https://github.com/IBE160-2026/G75-andersen-drage/pull/65) | The e2e test `archive.spec.ts:188` focused 'Vis arkiv' in the toast before Note B's toast replaced Note A's, so focus fell to `body` and Enter did nothing | CI: failed on PR #64 (run 46897405422) | The test waits for both "arkivert" toasts before it moves on; no app change |
| [#68](https://github.com/IBE160-2026/G75-andersen-drage/pull/68) | The e2e test `shell.spec.ts:61` pressed Tab when the `h1` was visible but not yet focused (`Screen` focuses it in an effect after commit), so the skip-link test was flaky | Flaky in many full runs during Epic 4; epic-4 retro finding V3 | The test waits for `expect(h1).toBeFocused()` before the first Tab; no app change |

The manual passes for Story 2.x ([2.1–2.2](qa/story-2-1-2-2-manual-pass.md), [2.3–2.4](qa/story-2-3-2-4-manual-pass.md), [2.5](qa/story-2-5-manual-pass.md)) found no F: their Findings tables hold only notes (N) and observations (O). The [Epic 1 manual pass](qa/epic-1-manual-pass.md) passed every row.

## Specs with no findings logged

These oneshot, refactor or small fix specs have no Review Triage Log rows.

| Spec | PR |
|---|---|
| [fix-gate-waits-for-status](implementation-artifacts/spec-fix-gate-waits-for-status.md) | [#16](https://github.com/IBE160-2026/G75-andersen-drage/pull/16) |
| [fix-demo-mode-empty-passages](implementation-artifacts/spec-fix-demo-mode-empty-passages.md) | [#27](https://github.com/IBE160-2026/G75-andersen-drage/pull/27) |
| [fix-start-round-under-readiness](implementation-artifacts/spec-fix-start-round-under-readiness.md) | [#33](https://github.com/IBE160-2026/G75-andersen-drage/pull/33) |
| [retro2-item-12-round-core-and-routes](implementation-artifacts/spec-retro2-item-12-round-core-and-routes.md) | [#38](https://github.com/IBE160-2026/G75-andersen-drage/pull/38) |
| [fix-retro3-item-18-simpler-mode-from-note](implementation-artifacts/spec-fix-retro3-item-18-simpler-mode-from-note.md) | [#49](https://github.com/IBE160-2026/G75-andersen-drage/pull/49) |
| [retro3-item-17-reset-consistency](implementation-artifacts/spec-retro3-item-17-reset-consistency.md) | [#55](https://github.com/IBE160-2026/G75-andersen-drage/pull/55) |
| [retro3-item-20-split-db](implementation-artifacts/spec-retro3-item-20-split-db.md) | [#53](https://github.com/IBE160-2026/G75-andersen-drage/pull/53) |
| [retro3-item-21-e2e-helpers](implementation-artifacts/spec-retro3-item-21-e2e-helpers.md) | [#51](https://github.com/IBE160-2026/G75-andersen-drage/pull/51) |
| [fix-retro3-f7-last-practised-every-answer](implementation-artifacts/spec-fix-retro3-f7-last-practised-every-answer.md) | [#57](https://github.com/IBE160-2026/G75-andersen-drage/pull/57) |

## How this log was built

- **Source:** the `## Review Triage Log` section of every `spec-*.md` in [implementation-artifacts/](implementation-artifacts/), except the spec for this log (`spec-5-3-qa-log.md`), plus the README findings in `.docs/qa/` and the descriptions of PRs #7, #65 and #68. AGENTS.md pitfalls and retro findings are not separate sources: the fix specs' triage logs cover the retro fixes.
- **Counting:** a one-off script (not committed) read every table in that section and found the columns by header name: the one containing "verdict" and the one containing "route". A row is a defect when its route starts with or contains `patch`. Severity is the first word of the verdict, so `medium (pre-verified)` counts as medium and `low (gap)` as low. Specs with several review passes have one table per pass; each patch row is counted once. Cells are split on `|` outside code spans, and the route is the last cell: Story 1.4 BH7 has unescaped `|` inside a code span, and a split that ignores code spans gives 236 (173 low). One table row is one triage row: where the ID cell lists several IDs (for example "B8a, E6, E7, E8"), those are the reviewers' findings merged into that one defect, so it counts once.
- **Found by:** the triage row's Source or Layer column, the layer named in brackets after the finding, or the ID prefix (BH or B = Blind Hunter, EC, ECH or E = Edge Case Hunter, VG or V = Verification Gap), using the legend above each spec's table.
- **PRs:** from `git log --merges main`, matched to each spec by its branch name.
- **Edge cases:** 7 counted defects were not fully fixed in their PR. Every patch route was searched for "defer", "attempted", "only", "not added" and "not re-run":
  - Story 1.3 B4 (low): "patch (schemaVersion only)"; the duplicated key and validation in `e2e/seed.ts` stay.
  - Story 1.10 row 5 (medium): unit test added; "the e2e for the other-tab path is not added".
  - Story 2.1 VG3 (medium): "patch attempted", then deferred by Tor in `deferred-work.md`.
  - Story 2.2 BH13 (low): "patch (header only)".
  - Story 5.1 row 2 (medium): counts stored, caveat added; "probe not re-run".
  - Story 5.1 row 3 (low): routed "defer (deferred-work.md); doc comment patched"; it contains `patch`, so it counts, but only the doc comment was fixed.
  - fix-retro4-item-23 BH12 (low): "patch (D-37 pointer only)".
- **Result:** from code review 1 high, 62 medium and 174 low, 237 in total, in 37 specs; outside code review 8 more (1 medium, 4 low, 3 not rated); 245 in all.
