# Epic 3 Context: Come back and go deeper

<!-- Compiled from planning artifacts. Edit freely. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Turn the one-sitting Core loop from Epics 1–2 into something the student can return to. 'Dine notater' lists every stored Note and reopens it with no AI call. Re-supplying a known Note reuses the cache. Progress survives restarts, interrupted Rounds and broken storage. The Readiness Score with its gap note shows how ready the student is, and how much of the Note the app could not cover. Pasting text and Explain Simpler round off the epic. Tier: Then. Build order is 3.1 → 3.2 → 3.5 → 3.3 → 3.7 → 3.4 → 3.6 (numbering kept). If milestone M3 (Epic 3 done, 2026-12-08) is at risk, cut 3.6 first, then 3.4, and record each cut in `.docs/deviations.md`. Feature freeze is 2026-12-09.

## Stories

- Story 3.1: 'Dine notater' start screen
- Story 3.2: Readiness Score and gap note
- Story 3.3: Recognize a known Note and reuse the cache
- Story 3.4: Paste text as a Note
- Story 3.5: Survive an interrupted Round
- Story 3.6: Explain Simpler
- Story 3.7: Robust storage

## Requirements & Constraints

- **'Dine notater':** shown after the Consent decision and from the brand link. It lists the non-archived Notes, newest `lastPractisedAt` first and never-practised last. Opening a row makes zero Proxy requests. When there are no Notes, `start.empty` is the `h1` and the 'Legg til et notat' heading is hidden. `lastPractisedAt` is set in the same transaction that completes a Round. `row.lastPractised` (today / yesterday / n days / never) is unit-tested.
- **Readiness:** `core/readiness(concepts, progress)` returns known ÷ eligible as a whole percent, with halves rounded up (5/8 → 63 %), and `null` with zero eligible concepts. It also returns the count of not-covered concepts. It is computed on render and never persisted. It reads 0 % before the first Round. The score is `readiness` ("Klar for eksamen [{n} %]", where the bracketed value renders in `<strong>` with `accent-strong`). The gap note is its own key, `readiness.gap` (`readiness.gapOne` for exactly one), and always sits next to the score when ≥ 1 concept is not covered. On rows, the gap note shows only when the count is > 0. With zero eligible concepts, neither the score nor the gap note renders anywhere.
- **Cache (FR-4):** a hit (same Note Hash and `currentCacheKey` = `{noteHash}:{promptVersion}:{model}` from `/api/status`, whatever the file name) opens the stored overview with Mastery and no request. If the key changed, the Note is regenerated. On success, one transaction replaces the set, keeps `conceptProgress` for surviving concept IDs, prunes the rest and updates `currentCacheKey`. Re-supplying an archived Note restores it (`archived: false`) with its history. A failed or below-minimum generation caches nothing and leaves the existing set untouched. 'Prøv igjen' always bypasses the cache.
- **Paste (FR-2):** runs the same pipeline as `.txt`, with the same rejections (`err.noText`, `err.tooShort`, `err.tooLong`) shown inline through `aria-describedby` + `aria-invalid`. The title is the first line (≤ 80 chars) and `sourceType` is `"paste"`. Pasting text that was earlier uploaded as `.txt` gives the same Note Hash and reconnects to the same Note. Both inputs are disabled while a generation is pending. New keys from Story 3.4 (D-31): `start.paste.label` ("Lim inn tekst") and `err.noText.paste` (empty paste, shown at the text area).
- **Interrupted Round (FR-15):** a Round with ≥ 1 answer and no `completedAt` shows `banner.interrupted` ("{n} av {m} besvart") with 'Fortsett' (primary) and 'Ny runde' (secondary). 'Start runde' is hidden while the banner shows. 'Fortsett' resumes the stored Item list at the first unanswered Item. 'Ny runde' sets the old Round to `abandoned`, keeps its answers scored and composes a new Round. Resume through the Round URL already shipped in Epic 2. The banner is what remains.
- **Explain Simpler (FR-16):** one AI call per press, never automatic. A second press while pending reuses the request. `canSend` is checked first. The Proxy makes one attempt (`SIMPLER_TIMEOUT_S=15`, no retry). It validates against `SimplerExplanation` (text, `passageId`, `quote`) and returns `{code: "simpler.fail"}` on any failure. Demo serves the Fixture's `simpler[itemId]` or fails. The browser runs the Quote Check on the result. If that fails, or on any error, it shows `simpler.fail` with the Item's own Quote. Nothing is persisted. Target: within 15 s (NFR-4).
- **Robust storage (FR-21):** older `schemaVersion` values go through tested migrations. Records that fail Zod validation or have an unknown version reset that Note only, with `storage.reset`. If IndexedDB is unavailable or hits a quota error, the app falls back to memory for the session and shows `storage.unavailable` persistently, and the full loop keeps working. `storage.warning` is shown once after Consent, the flag is stored in settings, and the text stays in Innstillinger › Lagring. Across tabs, the last write wins. The README documents this and the risk that the browser deletes storage.
- **NFRs/delivery:** WCAG 2.1 AA with an axe check, usable from 320 px, bokmål Microcopy keys. Tested: reload mid-Round, storage full or unavailable, cache hit with zero requests. Green CI, one branch + PR per story, README kept current, UI specs carry Manual checks and Carried items (fix and oneshot specs too).

## Technical Decisions

- **Records:** `notes` (`title` set at creation and never changed, `sourceType`, `passages`, `normalizationVersion`, `currentCacheKey`, `archived`, `importanceLevel`, `lastPractisedAt`), `studySets` (keyed by `cacheKey`), `conceptProgress`, `rounds` (`status: active | complete | abandoned`). All have a `noteHash` index. Demo Notes are keyed `demo:{noteHash}`.
- **Storage:** only `web/storage/` touches IndexedDB (records) and localStorage (settings, including the storage-warning-shown flag). Every record has a `schemaVersion`. An optional field with a default never bumps it, and readers ignore unknown fields. If the browser clears storage, the Consent gate shows again. With the memory fallback, Consent is asked once per session.
- **Mutation path:** UI event → pure `core/` → `storage/` → render via `NoteSession`. `api/` is single-flight per Note Hash (study-set) and per Item ID (simpler). Every request has an `AbortSignal`, and late responses for a closed Note are discarded.
- **Simpler contract:** a new Pydantic model in `proxy/app/schemas.py`. Regenerate and commit `web/api/schema.d.ts`. CI fails on a diff. Fixture shape: `{studySet, simpler: {<itemId>: <raw>}, model, promptVersion}`. Same OpenRouter routing and delimited Note data as study-set. The request body differs between the planning docs (`passages` vs `passage: {id, text}, item`). Settle it at the spec checkpoint.
- **Carried from the Epic 2 retro (open):**
  - Cache/regenerate story (3.3): a `complete` Round keeps its own copy of the questions it asked, so Resultat stays correct after the Study Set is replaced in place under the same key.
  - Story 3.5 (done): `startRound` checks the Note's current `cacheKey` in its transaction. A Round screen whose Round was ended in another tab returns to Notatoversikt instead of offering a retry that never succeeds.
  - First Epic 3 route page / e2e spec: extract the shared route-page loading. Move the copied e2e helpers (`axeBlocking`, `openOverview`, `quote`, `overflow`, the IndexedDB fault patch) into one module. Group `round.spec.ts` by story with `describe`.
  - Also check `deferred-work.md` for Epic 3 entries.
- **Conventions:** glossary terms in identifiers; ISO 8601 UTC; `{code}` errors, never thrown to React; no Note content in the console; CSS Modules with tokens; Radix for Tabs, Dialog, DropdownMenu and Switch; no `waitForTimeout` in e2e.

## UX & Interaction Patterns

- **'Dine notater':** `h1` "Dine notater", title "Dine notater · Torsas læringsassistent". Rows are `<li>` in a `<ul>`. The title is a real link stretched over the row, and a truncated title keeps the full title as its accessible name and `title`. Meta line: `row.lastPractised` · score · gap note. Later row controls (importance, 'Arkiver', Epic 4) are sibling Tab stops, never inside the link. `h2` 'Legg til et notat' with the drop zone sits below the list.
- **Readiness placement:** in the top bar on desktop, and in the Status strip at the top of the 'Studier' tab on mobile (Note name + score + gap note together). On Notatoversikt it is in `headline` size at the top of the study panel, above the start block. Update the Tab-order test in `e2e/notat.spec.ts` if it adds a stop.
- **Banner:** takes the start block's slot (under Readiness) and replaces 'Start runde', so there is one primary per view. It is a named region (`banner.label`, "Uferdig runde") with `banner.continue` ('Fortsett') as primary; 'Ny runde' reuses `result.next`.
- **Paste:** a text area with the visible label 'Lim inn tekst' and the button `start.paste.submit` ("Lag kort og quiz"), next to the drop zone.
- **Simpler:** 'Forklar enklere' (`simpler.button`) on the Flashcard back and on an answered Quiz Question. Loading shows inline in place. The result is a Quote block + reference, with `lang` set to the Note's language.
- **Microcopy (approved):** `start.empty`, `row.lastPractised`, `readiness`, `readiness.gap`, `readiness.gapOne`, `banner.interrupted`, `banner.label` / `banner.continue`, `simpler.button` / `simpler.fail`, `storage.warning` / `unavailable` / `reset`. Any new string gets a key and a `.docs/deviations.md` entry. Informal "du", no exclamation marks.

## Cross-Story Dependencies

- 3.1 provides the Note list that 3.2 fills with score and gap note. 3.3 reuses the 3.1 opening path (no Proxy call). 3.4 depends on 3.3 for reconnecting. 3.5 builds on the Round lifecycle and resume from Epic 2. 3.7 hardens the storage that 3.1, 3.3 and 3.5 write.
- From Epic 1–2: `VerifiedStudySet` and `verifyStudySet` (1.8), the extraction pipeline (1.4/1.5), Generating / 'Prøv igjen' (1.10), Demo Fixtures (1.13/1.14), `composeRound` / `updateMastery` / Round records (2.1–2.5), the D-25 Notatoversikt layout.
- Later: Epic 4 adds Importance Level, Arkiv and export (Lagring) to the 3.1 rows and the 3.7 settings. Story 5.3 reconciles the docs from the "Docs to update" column of the deviation log.
