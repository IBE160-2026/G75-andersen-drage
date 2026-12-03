# Quality rubric (Story 5.1)

How the manual parts of the content-quality measurement are judged. The results are in [report.md](report.md). The metrics come from the PRD (SM-1, SM-2, SM-3; counter-metrics SM-C1, SM-C2). Thresholds, Normalization and the minimum Quote length are never loosened to make a metric pass (SM-C2).

## Inputs

- **Reference notes and expected Key Concepts:** `reference-notes/` and `reference-notes/key-concepts/*.md` (Story 1.5): 12 concepts for `en-unit-testing.pdf`, 14 each for `nb-digital-verden.docx` and `nb-smidig-scrum.md`.
- **Study Sets:** the committed Fixtures `proxy/fixtures/{noteHash}.json` (raw draft in `studySet`, Simpler Explanations in `simpler`).
- **Shown Items:** `proxy/recordings/simpler-items.json`, written by `npm run export-simpler-items` with the browser's own `verifyStudySet`, restricted to the Key Concepts that the Proxy keeps (`validated` in `proxy/recordings/anthropic__claude-haiku-5.5/{noteHash}.json`; since D-43 the Proxy keeps the 15 best-ranked concepts). `export-simpler-items` verifies the Fixture's raw draft, so for a draft with more than 15 concepts it also lists Items of concepts the student never sees; those are left out here.
- **Probe runs:** `proxy/recordings/measurements/anthropic__claude-haiku-5.5.json` stores, per reference-note call, the concepts kept by `rules.py`, in rank order (`concepts`): as `{name, flashcards, quizQuestions}` (Item counts after `rules.py`) from now on; the file behind the current report predates the counts and holds names only.

## SM-1: concept coverage

An expected Key Concept is **matched** when some generated Key Concept

1. is kept by the Proxy and has at least one shown Flashcard or Quiz Question, and
2. has a `name` that is **the same term** as the expected concept, or **a clear synonym** of it.

Rules for "same term or clear synonym":

- Spelling, language and inflection do not matter: "Moore's Law" matches "Moores lov"; "Heksadesimale tall" matches "Heksadesimalsystemet".
- A synonym counts only when the Note itself, or common usage in the subject, treats the two as the same thing. "Automated testing frameworks" matches "Unit testing frameworks (xUnit, JUnit)" because the Note calls them "an automated unit testing framework".
- A combined generated concept matches every expected concept it **names**: "Sprintgjennomgang og retrospektiv" matches both "Sprintgjennomgang" and "Retrospektiv".
- A part of an expected concept counts when it is the head term: "TCP" matches "TCP/IP (IP ruter, TCP sikrer levering)". The words in brackets in the expected list are context, not required parts.
- An expected concept that pairs two co-equal terms ("Kompilator og tolk") is matched by a generated concept that names either term ("Kompilator"). This rule was formulated while judging the `PROMPT_VERSION` 4 Fixture, not before it.
- **For Tor's sign-off, so they are applied the same way in every run:** (1) the co-equal-terms rule above; (2) the verdict that "Binærsøk" alone does **not** match "Algoritmer (binærsøk vs. lineært søk)" (the bracket is context; "Binærsøk" is narrower), while "Algoritmer og binærsøk" does. The two pull in different directions (a part of a pair counts; a bracketed example does not), so Tor should confirm or overrule both together.
- **Not a match:** the opposite or contrast concept ("Fossefallsmodellen" does not match "Smidig utvikling (vs. fossefallsmodellen)"); a broader or narrower concept that does not name the expected one ("Sprintgjennomgang og retrospektiv" does not match "Sprint"); and a concept that only appears inside an Item's text but not as a generated Key Concept name.
- One generated concept may match several expected concepts, and several generated concepts may match the same expected one; each expected concept counts once.

**Probe runs (R1–R3).** The browser's Quote Check is not run on a probe call. Coverage there is judged on the concepts kept by `rules.py`, before the Quote Check: a concept counts if `rules.py` keeps it with at least one Item (`flashcards + quizQuestions > 0`; when only names are stored, on the name alone). `rules.py` keeps a concept with no Items, and a concept whose Items all fail the Quote Check would still count, so R1–R3 can over-count; with an SM-3 pass rate of about 95 % this is rare.

**SM-1 = matched expected concepts / expected concepts**, judged on each of the 3 probe runs per note and on the Fixture recording (4 Study Sets per note). The report shows each and the mean; **the mean is held to ≥ 80 %** (decision by Tor, 2026-12-02, after the `PROMPT_VERSION` 4 attempt).

## SM-3: Quote Check pass rate

Taken from `npm run evaluate` (`web/scripts/evaluate.ts`, unchanged): the share of generated Items whose Quote passes the browser's Quote Check, measured on the Study Set after the Proxy's trimming (`validated` in the recording). Threshold: ≥ 80 % per note. No manual judgment.

## SM-2: grounding spot check

**Sample.** 10 shown Items per note, 30 in all (decision by Tor, 2026-12-02). Drawn with Python's `random.Random(20261202).sample(items, 10)`, where `items` is the note's shown Items (see Inputs) sorted by `itemId`. The seed is fixed, so the same Fixtures give the same sample:

```python
import json, random, re, unicodedata

def concept_id(name):  # as web/core/ids.ts keyConceptId
    return "k-" + re.sub(r"[\W_]+", "-", unicodedata.normalize("NFC", name).lower()).strip("-")

for entry in json.load(open("proxy/recordings/simpler-items.json", encoding="utf-8")):
    h = entry["noteHash"]
    rec = json.load(open(f"proxy/recordings/anthropic__claude-haiku-5.5/{h}.json", encoding="utf-8"))
    kept = {concept_id(c["name"]) for c in rec["validated"]["concepts"]}
    items = sorted((i for i in entry["items"] if i["itemId"].rsplit(".", 1)[0] in kept), key=lambda i: i["itemId"])
    sample = random.Random(20261202).sample(items, 10)
    print(h[:12], sorted(i["itemId"] for i in sample))
```

**Verdict per Item: "follows from the cited Passage".** Read the Item's question and answer (for a Quiz Question: the correct option) next to the text of the Passage it cites (`passage` in `simpler-items.json`).

- **Yes** when every claim in the answer is stated in the Passage or follows from it directly, with no knowledge from outside the Passage. Rewording is fine. An answer that is shorter than the Passage is fine.
- **No** when the answer adds a claim that the Passage does not state (even a true one), contradicts the Passage, or answers a different question than the one asked.
- The question itself must be answerable from the Passage; a question about something the Passage does not cover is a No.

**SM-2 = Yes / sample size**, per note. Threshold: ≥ 90 %.

**Simpler Explanations (no threshold).** For the same 30 Items, the Simpler Explanation in the Fixture (`simpler[itemId].text`) is judged on one question: does it **avoid jargon**, that is, does it explain any technical term it uses, or use only terms the Note itself already uses? Additions that the Passage does not state are noted as observations.

## Who judges

Claude drafts every SM-1 match and SM-2 verdict; Tor reads, corrects and signs off (decision by Tor, 2026-12-02). The report says "drafted by Claude, checked by Tor" and records the sign-off date. Until the sign-off is recorded, the report's manual results are drafts.
