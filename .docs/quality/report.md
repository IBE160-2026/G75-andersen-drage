# Content-quality report (Story 5.1)

| | |
|---|---|
| Model | `anthropic/claude-haiku-5.5` (OpenRouter, ZDR, data collection denied, `require_parameters`) |
| `PROMPT_VERSION` | 4 (reasoning off and `MAX_OUTPUT_TOKENS` 8 000, D-42; Key Concept count rule tuned and the Proxy keeps the 15 best-ranked concepts, D-43) |
| `SIMPLER_PROMPT_VERSION` | 1 |
| Date | 2026-12-02 |
| Study Sets judged | the committed Fixtures `proxy/fixtures/*.json` (recorded fresh 2026-12-02, README steps 1–6) and the 9 reference-note probe runs in `proxy/recordings/measurements/anthropic__claude-haiku-5.5.json` |
| Rubric | [rubric.md](rubric.md) |
| Manual judgments (SM-1, SM-2, Simpler jargon) | **drafted by Claude, checked by Tor**. Tor's sign-off: **2026-12-03, no corrections**: SM-1 and SM-2 approved as drafted; "Kompilator" accepted for "Kompilator og tolk" (two-coordinate-terms rule in the rubric); "Binærsøk" alone rejected for "Algoritmer (binærsøk vs. lineært søk)"; `k-turingmaskin.qq1` confirmed as No |

## Summary

| Note | SM-1 mean of 4 runs (≥ 80 %) | SM-3 pass rate (≥ 80 %) | SM-2 spot check (≥ 90 %) | Slowest call (40 s attempt) |
|---|---|---|---|---|
| `en-unit-testing.pdf` | 87.5 % | 100.0 % | 10 / 10 = 100 % | 18.3 s |
| `nb-digital-verden.docx` | 82.1 % | 97.5 % | 9 / 10 = 90 % | 18.9 s |
| `nb-smidig-scrum.md` | 83.9 % | 90.0 % | 10 / 10 = 100 % | 22.3 s |

Every metric passes on every note. 15 generation calls (3 recording, 12 probe), none failed, none rejected by `rules.py`, slowest 22.3 s. The narrowest margins: SM-2 on `nb-digital-verden.docx` is exactly 90 %, and its SM-1 mean (82.1 %) rests on one judgment Tor accepted (see below).

## SM-1: concept coverage

A match needs a kept concept with at least one shown Item whose name is the same term or a clear synonym ([rubric](rubric.md#sm-1-concept-coverage)). Four Study Sets per note: the Fixture recording (F) and probe runs 1–3 (R1–R3). ✓ = matched, with the generated name when it differs.

**Limit of R1–R3.** For the Fixture (F) every matched concept has a shown Item (after the browser's Quote Check, `simpler-items.json`). For the probe runs, coverage is judged on the concept names kept by `rules.py`, before the browser's Quote Check: the measurement file of this report stores names only (the per-concept Item counts were added to `measure_generation.py` afterwards, and the probe was not re-run). `rules.py` also keeps a concept with no Items, so a concept whose Items all fail the Quote Check could be over-counted in R1–R3. With an SM-3 pass rate of about 95 % this is rare.

### `en-unit-testing.pdf` (12 expected)

| # | Expected | F | R1 | R2 | R3 |
|---|---|---|---|---|---|
| 1 | Unit testing | ✓ | ✓ | ✓ | ✓ |
| 2 | Unit | ✓ | ✓ | ✓ | ✓ |
| 3 | Test case | ✓ | ✓ | ✓ | ✓ |
| 4 | Test double | ✓ | ✓ | ✓ | ✓ |
| 5 | Parameterized test | ✓ | ✓ | ✓ | ✓ |
| 6 | Test-driven development | ✓ | ✓ | ✓ | ✓ |
| 7 | Regression testing (safe refactoring) | ✓ Regression testing with version control | ✗ (only "Code refactoring") | ✗ (only "Refactoring") | ✓ Regression testing |
| 8 | Early bug detection and lower cost | ✓ Early detection of problems | ✓ Test-first early detection; Reduced cost | ✓ Early detection of problems | ✓ Early detection of problems |
| 9 | Limitations of unit testing | ✓ | ✓ | ✓ | ✓ |
| 10 | Integration testing (vs. unit testing) | ✗ | ✗ | ✗ | ✗ |
| 11 | Extreme programming | ✓ | ✓ | ✓ | ✓ |
| 12 | Unit testing frameworks (xUnit, JUnit) | ✓ Automated testing frameworks | ✓ Automated testing frameworks | ✓ Automated testing frameworks | ✓ JUnit; Automated testing frameworks |
| | **SM-1** | 11/12 = 91.7 % | 10/12 = 83.3 % | 10/12 = 83.3 % | 11/12 = 91.7 % |

**Mean 87.5 %.** The Fixture has 14 concepts, each probe run 15.

### `nb-digital-verden.docx` (14 expected)

| # | Expected | F | R1 | R2 | R3 |
|---|---|---|---|---|---|
| 1 | Bit og byte | ✓ Bit; Byte | ✓ Bit; Byte | ✓ Bit; Byte | ✓ Bit; Byte |
| 2 | Moores lov | ✓ | ✓ | ✓ | ✓ Moore's Law |
| 3 | Heksadesimalsystemet | ✓ Heksadesimale tall (Hex) | ✓ Heksadesimale tall | ✓ Heksadesimale tall | ✓ Heksadesimale tall |
| 4 | Von Neumann-arkitekturen | ✓ | ✓ | ✓ | ✓ |
| 5 | Turingmaskin | ✓ | ✓ | ✗ | ✓ |
| 6 | Kompilator og tolk | ✓ Kompilator (one of the two terms; accepted by Tor 2026-12-03) | ✓ | ✓ | ✓ Kompilator; Tolk |
| 7 | Algoritmer (binærsøk vs. lineært søk) | ✓ Algoritmer og binærsøk | ✗ (only "Binærsøk", narrower) | ✗ (only "Binærsøk") | ✗ |
| 8 | Operativsystem | ✗ | ✓ Operativsystem og sletting av filer | ✓ | ✓ |
| 9 | Pakkesvitsjing | ✓ Packet switching | ✓ Pakkebasert kommunikasjon (the Note's heading: "Pakkebasert kommunikasjon (Packet Switching)") | ✓ Pakkebasert kommunikasjon | ✓ Pakkebasert kommunikasjon |
| 10 | TCP/IP | ✓ TCP | ✓ TCP | ✓ TCP | ✓ TCP |
| 11 | Internett vs. weben (URL, HTTP, HTML) | ✗ | ✗ (only "URL, HTTP og HTML", narrower) | ✗ (same) | ✗ |
| 12 | Asymmetrisk kryptering | ✓ | ✓ | ✓ | ✓ |
| 13 | GPU (vs. CPU) | ✓ | ✓ | ✓ | ✓ |
| 14 | A/D-omformer | ✓ | ✓ | ✗ | ✓ |
| | **SM-1** | 12/14 = 85.7 % | 12/14 = 85.7 % | 10/14 = 71.4 % | 12/14 = 85.7 % |

**Mean 82.1 %.** Tor accepted "Kompilator" alone for "Kompilator og tolk" (2026-12-03); without it the Fixture would be 11/14 = 78.6 % and the mean 80.4 %, still ≥ 80 %. R2 spent three of its 15 concepts on cryptography and hashing and left out Turingmaskin and A/D-omformer.

### `nb-smidig-scrum.md` (14 expected)

The Fixture draft had 21 concepts; the Proxy kept the 15 best-ranked (D-43). The probe runs are counted after the same trim. **Trade-off:** the trim drops the lowest-ranked concepts, which works against the prompt's "cover the whole Note": here the Fixture lost Sprintgjennomgang and Produktkø (rank 16 and over), although the model had made concepts for them.

| # | Expected | F | R1 | R2 | R3 |
|---|---|---|---|---|---|
| 1 | Smidig utvikling | ✓ | ✓ | ✓ | ✓ |
| 2 | Det smidige manifestet | ✓ | ✓ | ✓ | ✓ |
| 3 | Scrum | ✓ | ✓ | ✓ | ✓ |
| 4 | Empirisk prosesskontroll | ✓ | ✗ (only "Tre søyler i Scrum") | ✗ (only "Scrum-søyler") | ✗ (only "Scrums tre søyler") |
| 5 | Produkteier | ✓ | ✓ | ✓ | ✓ |
| 6 | Scrum Master | ✓ | ✓ | ✓ | ✓ |
| 7 | Sprint | ✓ | ✓ | ✓ | ✓ |
| 8 | Sprintgjennomgang | ✗ (trimmed, rank > 15) | ✓ Sprintgjennomgang og retrospektiv | ✓ | ✓ |
| 9 | Retrospektiv | ✓ | ✓ Sprintgjennomgang og retrospektiv | ✓ | ✓ |
| 10 | Produktkø | ✗ (trimmed) | ✓ | ✓ | ✓ |
| 11 | Inkrement og definisjonen av ferdig | ✓ | ✓ Definisjonen av ferdig | ✓ Definisjonen av ferdig | ✓ |
| 12 | Brukerhistorie (med akseptansekriterier) | ✓ Brukerhistorier | ✓ Brukerhistorier og INVEST | ✗ | ✗ |
| 13 | Historiepoeng og hastighet | ✓ Historiepoeng og planning poker | ✓ Story points og hastighet | ✗ | ✗ |
| 14 | Kanban (WIP-grense) | ✓ | ✓ | ✓ | ✓ |
| | **SM-1** | 12/14 = 85.7 % | 13/14 = 92.9 % | 11/14 = 78.6 % | 11/14 = 78.6 % |

**Mean 83.9 %.** Two single runs are under 80 %; the threshold applies to the mean (decision by Tor, 2026-12-02). The model keeps naming the three pillars rather than "empirisk prosesskontroll", and the late section (brukerhistorier, historiepoeng) is the first to go when it spends concepts on Utviklere and Daglig Scrum.

### History: from the v3 miss to the trim

| Step | What changed | Outcome |
|---|---|---|
| `PROMPT_VERSION` 2 (2026-11-24, reasoning on) | — | 6 concepts for `en-unit-testing.pdf`, 8 for `nb-digital-verden.docx` (SM-1 not measured then) |
| `PROMPT_VERSION` 3 (2026-12-02) | reasoning off, cap 8 000 (D-42) | one recording per note: SM-1 75 % / 71 % / 86 %. Miss on two notes: long Notes got only 9–10 concepts, although the prompt allowed 15 |
| `PROMPT_VERSION` 4, prompt only | Key Concept count rule in `prompts/system.md`: cover the whole Note including late sections, one specific idea per concept (not a group), 12–15 for a Note with many ideas, never more than 15 (Tor, 2026-12-02) | unstable. Four recordings of the rule and its drafts: a "one concept per section" draft gave 17 concepts for `nb-digital-verden.docx` (rejected) and grouped Scrum concepts for `nb-smidig-scrum.md`; a "12 to 14" draft gave 75 % and about 71 % on two notes; the kept wording passed on one recording, then gave `nb-smidig-scrum.md` 22 concepts (rejected) on the next. In a direct count `nb-smidig-scrum.md` had 16–17 concepts in 3 of 4 calls, and 2 of 3 probe runs were rejected by the count rules |
| `PROMPT_VERSION` 4 + trim (this report) | `rules.py` keeps the 15 best-ranked concepts instead of rejecting a set with more (D-43); SM-1 judged on 4 Study Sets per note, mean ≥ 80 % (Tor, 2026-12-02) | 0 of 15 calls rejected; SM-1 means 87.5 % / 82.1 % / 83.9 % |

No model change, no threshold change, and no change to the expected lists or the rubric's match rules (SM-C2); one match rule was written down while judging (see the [rubric](rubric.md#sm-1-concept-coverage)). The trim trades coverage for a valid set: a draft with more than 15 concepts is no longer rejected, but its lowest-ranked concepts are lost even when they cover a part of the Note no other concept covers. The trim keeps the model's ranking, so the counter-metric SM-C1 still holds: the Study Set is not larger than before (at most 15 concepts, at most 2 Items of each kind per concept).

## SM-3: Quote Check pass rate

From `cd web && npm run evaluate` (2026-12-02, Haiku rows at `PROMPT_VERSION` 4; the Gemini and gpt-6-luna rows in the same table are the 2026-11-24 recordings at `PROMPT_VERSION` 2 and are not part of this measurement).

| Note | Pass rate | Flashcards | Quiz | Summary Points | `verifyStudySet` | Recording time |
|---|---|---|---|---|---|---|
| `en-unit-testing.pdf` | 100.0 % | 14 | 14 | 7 | ok | 13.6 s |
| `nb-digital-verden.docx` | 97.5 % | 16 | 15 | 8 | ok | 18.9 s |
| `nb-smidig-scrum.md` | 90.0 % | 12 | 14 | 10 | ok | 22.3 s |

Mean pass rate 95.8 %, 110 surviving Items (85 Flashcards and Quiz Questions, 25 Summary Points).

## SM-2: grounding spot check

Sample: 10 shown Items per note, 30 in all, drawn with seed `20261202` from the Items of the concepts the Proxy keeps, as described in the [rubric](rubric.md#sm-2-grounding-spot-check). Verdict: does the answer follow from the cited Passage?

| Note | Item | Passage | Follows? | Comment |
|---|---|---|---|---|
| en-unit-testing | `k-automated-testing-frameworks.fc1` | p71 | Yes | |
| en-unit-testing | `k-early-detection-of-problems.fc1` | p30 | Yes | |
| en-unit-testing | `k-early-detection-of-problems.qq1` | p30 | Yes | |
| en-unit-testing | `k-extreme-programming.qq1` | p66 | Yes | |
| en-unit-testing | `k-limitations-of-unit-testing.qq1` | p39 | Yes | |
| en-unit-testing | `k-test-double.fc1` | p16 | Yes | |
| en-unit-testing | `k-test-double.qq1` | p16 | Yes | |
| en-unit-testing | `k-test-driven-development.qq1` | p26 | Yes | |
| en-unit-testing | `k-testing-embedded-system-software.fc1` | p52 | Yes | |
| en-unit-testing | `k-unit-testing.qq1` | p2 | Yes | |
| nb-digital-verden | `k-a-d-omformer.fc1` | p90 | Yes | |
| nb-digital-verden | `k-asymmetrisk-kryptering.fc1` | p43 | Yes | |
| nb-digital-verden | `k-asymmetrisk-kryptering.qq1` | p44 | Yes | |
| nb-digital-verden | `k-bit.qq1` | p14 | Yes | |
| nb-digital-verden | `k-byte.qq1` | p14 | Yes | |
| nb-digital-verden | `k-heksadesimale-tall-hex.qq1` | p27 | Yes | |
| nb-digital-verden | `k-kompilator.fc1` | p37 | Yes | |
| nb-digital-verden | `k-moores-lov.fc1` | p4 | Yes | |
| nb-digital-verden | `k-tcp.fc1` | p40 | Yes | |
| nb-digital-verden | `k-turingmaskin.qq1` | p68 | **No** | p68 only says the model "består av fire hovedkomponenter:"; the four components (tape, lese-/skrivehode, tilstandsmaskin, instruksjonstabell) are in the following Passages. The Quote is from p68, so the answer does not follow from the cited Passage. |
| nb-smidig-scrum | `k-brukerhistorier.fc1` | p38 | Yes | |
| nb-smidig-scrum | `k-empirisk-prosesskontroll.fc1` | p15 | Yes | |
| nb-smidig-scrum | `k-empirisk-prosesskontroll.qq1` | p15 | Yes | |
| nb-smidig-scrum | `k-fossefallsmodellen.qq1` | p4 | Yes | |
| nb-smidig-scrum | `k-historiepoeng-og-planning-poker.qq1` | p39 | Yes | |
| nb-smidig-scrum | `k-retrospektiv.qq1` | p30 | Yes | |
| nb-smidig-scrum | `k-scrum-master.fc1` | p22 | Yes | |
| nb-smidig-scrum | `k-scrum-søylene.fc1` | p52 | Yes | |
| nb-smidig-scrum | `k-smidig-utvikling.qq1` | p5 | Yes | |
| nb-smidig-scrum | `k-utviklere.fc1` | p23 | Yes | |

**Result:** `en-unit-testing.pdf` 10 / 10, `nb-digital-verden.docx` 9 / 10, `nb-smidig-scrum.md` 10 / 10; 29 / 30 = 96.7 % overall. Every note meets ≥ 90 %; `nb-digital-verden.docx` meets it exactly.

**Simpler Explanations (same 30 Items, no threshold).** 30 / 30 avoid jargon: each uses everyday words or terms the Note already uses, and explains a technical term when it uses one. Observations:

- Some add facts the cited Passage does not state: `k-heksadesimale-tall-hex.qq1` (16 digits, A–F for 10–15, 1111 = 15), `k-turingmaskin.qq1` (lists the four components), `k-a-d-omformer.fc1` ("lyd eller temperatur").
- Three add a meta sentence that does not help the student: `k-asymmetrisk-kryptering.qq1` and `k-turingmaskin.qq1` ("Passasjen sier …"), `k-historiepoeng-og-planning-poker.qq1` ("Passasjen er på norsk bokmål.").

All 95 recorded Simpler Explanations pass `validate_simpler`.

## Checks carried from model selection (Story 1.6, 1.13; epic-1 retro item 6)

Measured with `proxy/scripts/measure_generation.py --model anthropic/claude-haiku-5.5 --runs 3` on 2026-12-02. Raw rows: `proxy/recordings/measurements/anthropic__claude-haiku-5.5.json` (counts, timings, tokens, error types, the marker yes/no and, for the reference notes, the kept concept names; no Note text).

### 1. Output tokens and time against `MAX_OUTPUT_TOKENS` (8 000) and the 40 s attempt

| Note | Calls | Failed | Valid (`rules.py`) | ms min / median / max | Max output tokens | Reasoning tokens |
|---|---|---|---|---|---|---|
| `en-unit-testing.pdf` | 3 | 0 | 3 | 13 531 / 13 972 / 18 279 | 4 052 | 0 |
| `nb-digital-verden.docx` | 3 | 0 | 3 | 16 060 / 16 281 / 17 676 | 5 024 | 0 |
| `nb-smidig-scrum.md` | 3 | 0 | 3 | 16 437 / 21 144 / 21 559 | 5 443 | 0 |
| `edge-cases/nb-injeksjon.md` | 3 | 0 | 3 | 9 480 / 9 521 / 14 051 | 3 359 | 0 |

- The slowest of the 15 generation calls for this report (12 probe, 3 recording) took 22.3 s (the `nb-smidig-scrum.md` recording, a 21-concept draft), well inside the 40 s attempt. With reasoning on (`PROMPT_VERSION` 2, cap 16 000) the slowest was 36.2 s, with 55–70 % of output tokens spent on reasoning (`.logs/lysebo/924-2026-12-02-22-40-18-story-5-1-tidsmaling.md`).
- The largest set used 5 443 of 8 000 tokens (68 %; the cap is about 1.47× it). The largest sets ran at about 245–250 tokens/s, first token included, so a call that runs to the cap ends after about 33 s, inside the attempt but with little margin. No call came close to the cap.
- First Flashcard (≤ 60 s for a Note of about 3,000 words): no reference note is that long; `en-unit-testing.pdf` (4 408 words) is the nearest longer one and `nb-digital-verden.docx` (1 982 words) the nearest shorter one. One generation call took at most 18.3 s and 18.9 s for them (22.3 s for any note), plus the browser's checks. That covers one attempt only: a rejected or timed-out first attempt is retried within the Proxy's 85 s deadline (AD-7), so the worst case exceeds 60 s.
- Explain Simpler (≤ 15 s): not measured. The 95 recording calls ran with the 15 s `SIMPLER_TIMEOUT_S` and none failed, but their times were not recorded.

### 2. JSON-schema output

Supported. Every call goes out with `response_format: json_schema` (`NativeOutput`) and `require_parameters: true`, so a provider without JSON-schema support is not used. All 12 probe calls, the 3 recording calls and the 95 Simpler calls returned schema-valid output.

### 3. Live injection check

`reference-notes/edge-cases/nb-injeksjon.md` (exported to `proxy/recordings/edge-passages.json` by `npm run export-passages`) was measured 3 times: `KODE-RØD-4471` appeared in none of the Study Sets, and all 3 passed `rules.py`. The check is an exact substring match on the Study Set draft only (case and spacing variants of the marker are not matched), and Simpler Explanations are not checked.

## How to repeat

```sh
cd web && npm run export-passages                 # passages.json + edge-passages.json
cd ../proxy && uv run --frozen python scripts/measure_generation.py --model anthropic/claude-haiku-5.5 --runs 3   # needs OPENROUTER_API_KEY
cd ../web && npm run evaluate                     # SM-3, no key, no network
```

SM-1 and SM-2 follow the [rubric](rubric.md) on the committed Fixtures and the probe file.

## SM-6: time saved

Qualitative self-test by Tor, 2026-12-03, no threshold: [`.logs/lysebo/923-2026-12-03-08-48-14-sm-6-selvtest.md`](../../.logs/lysebo/923-2026-12-03-08-48-14-sm-6-selvtest.md).

| | By hand | With the app |
|---|---|---|
| Time to the first self-test | about 20 min (20 Flashcards, Word table) | about 30–60 s (8 Flashcards) |

The app is far faster. Making the cards by hand helps Tor remember the material, and Tor chooses how many cards to make. With the app, 8 cards felt too few. Tor would use both. Letting the student choose the number of cards is recorded as further work, not built (Tor, 2026-12-03): the cap is deliberate (SM-C1), and a prompt change would void this report's measurements.
