# Keyboard and accessibility checklist (UJ-1)

Story 5.2 (NFR-6, NFR-7, UX-DR35). This is the manual check that NFR-6 asks for next to the automated axe check: one walk through UJ-1 without a mouse, in two browsers, at 320 px, at 200 % zoom and in forced colors, plus a short NVDA pass. A short "Other flows" section covers the screens outside UJ-1 at desktop and 320 px. Expected results come from EXPERIENCE.md › Accessibility Floor and Page structure, checked against the code. When a row disagrees with what you see, record an F. If the checklist turns out to be wrong rather than the app, note that in Findings.

**Run by:** Tor · **Date:** 2026-12-03 · **Build:** commit ab1eec1 · **Chromium:** Google Chrome 158.0.8127.89 · **Firefox:** version 161.0 · **NVDA:** version 2026.3.2 (browser Chrome 158.0.8127.89) · **Windows:** Windows 11 Enterprise 25H2 (build 26200.9974), contrast theme for CF Night sky, screen resolution 2560 × 1440

## Matrix

Every run is keyboard only. The columns are separate runs (D-44: Firefox runs keyboard and 200 % zoom only):

| Column | Browser | Setting |
|---|---|---|
| **C** | Chromium | Desktop window (about 1280 px wide), 100 % zoom |
| **C320** | Chromium | Device toolbar 320 × 640 |
| **CZ** | Chromium | Desktop window, zoom 200 % |
| **CF** | Chromium | Desktop window, forced colors |
| **F** | Firefox | Desktop window, 100 % zoom |
| **FZ** | Firefox | Desktop window, zoom 200 % |

At 200 % zoom a 1280 px window is 640 CSS px wide. That is below the 768 px breakpoint, so CZ and FZ get the 'Studier' / 'Kilde' tabs, like C320. Rows marked *desktop* apply to C, CF and F; rows marked *tabs* apply to C320, CZ and FZ. Put **—** in a cell that does not apply.

**First Tab on every screen.** When a screen opens, focus is on its `h1`, and the first Tab from there goes to the skip link 'Gå til hovedinnhold' (on every screen, not only Start). Rows that say "Tab from the `h1`" start after that: press Tab once for the skip link, check it, then go on (Tab moves on to the top bar, then into the page).

**Announcements.** In the columns without a screen reader, a row that says "announced" passes when the text appears on screen; NVDA checks that it is actually read (section 10).

## Setup

1. Build from the branch under test, then start the stack: `docker compose up -d --build proxy web`. `.env` must hold a live `OPENROUTER_API_KEY`, because step 2 uploads a real file. Note the commit (`git rev-parse --short HEAD`) in the header.
2. Use a fresh **private window** for each column, and **close every private window of that browser first**: open private windows share one session, so a second one would inherit the Consent and the Note. Each column then makes one live generation call (about 30 s and a few cents): the upload in section 2. The offline test in 3.3 never reaches the Proxy. Do not close the window in the middle of a column: that deletes the stored Note.
3. **Keys:** Tab, Shift+Tab, Enter, Space, arrow keys, Esc, 1–4, plus the file dialog's own keys. No mouse, no touchpad.
4. **320 px (C320):** DevTools › device toolbar (Ctrl+Shift+M) › *Responsive* 320 × 640, and set the device type to **Desktop** (toolbar ⋮ › *Add device type* if the menu is hidden), so no touch is emulated and the keyboard hints show; then reload. Check for horizontal scroll in the Console: `document.documentElement.scrollWidth > innerWidth` must be `false`. Run the check on every screen.
5. **200 % zoom (CZ, FZ):** Ctrl+0, then Ctrl++ until the zoom shows 200 %. Use the same horizontal-scroll check.
6. **Forced colors (CF):** Windows › Settings › Accessibility › Contrast themes › *Desert* (or *Night sky*), then Apply. Switch it off after the run. The DevTools emulation (Rendering › *Emulate CSS media feature forced-colors*) does not change the system colors, so use the Windows theme.
7. **Failure view:** DevTools › ⋮ › More tools › Network conditions › *Offline* (or the Network tab's throttling menu) before 'Velg fil' gives `err.generation`. Ctrl+Shift+P opens the command menu only with focus inside DevTools; on the page it opens Print. In Firefox use the menu › More tools › Work offline (Alt, then File › Work Offline).
8. **Test file:** `reference-notes/nb-smidig-scrum.md` (any reference note works).
9. **NVDA:** not installed on the run machine. Download it from <https://www.nvaccess.org/download/> and choose *Create portable copy*. Run the NVDA pass in Firefox or Chromium at desktop width. NVDA starts in browse mode, which takes Space and 1–4 for itself: use Tab to the buttons, or switch to focus mode with NVDA+Space before you test shortcuts.

Mark each cell **P** (pass) or **F** (fail). Note every F under *Findings*.

## 1. Consent (UJ-1 step 1)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 1.1 | Open <http://localhost:3000> | The Consent dialog "Før du starter" shows "Notatet ditt sendes til OpenRouter … for å lage kort og quiz."; focus is on 'Les mer' with a visible focus ring |P|P|P|P|P|P|
| 1.2 | Tab, Shift+Tab around the dialog | Focus stays in the dialog: 'Les mer' → 'Nei takk, vis demo' → 'Jeg forstår, fortsett' → back to 'Les mer'. The page behind cannot be reached |P|P|P|P|P|P|
| 1.3 | Esc | Nothing happens. The gate cannot be closed without a choice |P|P|P|P|P|P|
| 1.4 | Enter on 'Les mer', then again | The four points open, then close; focus stays on 'Les mer' |P|P|P|P|P|P|
| 1.5 | Enter on 'Jeg forstår, fortsett' | The dialog closes; focus is on the `h1` "Dine notater: ingen ennå"; the page title starts "Dine notater" |P|P|P|P|P|P|
| 1.6 | Layout | The dialog fits and its buttons wrap; no horizontal scroll; the buttons are at least 44 px high |P|P|P|P|P|P|

## 2. Start and upload (UJ-1 steps 2–3)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 2.1 | Tab once from the `h1` | Focus is on the skip link 'Gå til hovedinnhold', which is visible |P|P|P|P|P|P|
| 2.2 | Enter on the skip link, then Tab on | Focus goes back to the `h1`; Tab then reaches the drop zone's 'velg fil', the 'Lim inn tekst' text area, 'Lag kort og quiz' and 'Prøv demomodus', in visual order |P|P|P|P|P|P|
| 2.3 | Shift+Tab back to the top bar | The brand link, then the theme toggle (icon only: sun in light mode, moon in dark) and 'Innstillinger' (desktop), or 'Mer' (320 px and zoom), each show a focus ring |P|P|P|P|P|P|
| 2.4 | Enter on 'velg fil' | The system file dialog opens |P|P|P|P|P|P|
| 2.5 | Pick the test file with the keyboard (type the path in the file-name box, then Enter) | Genererer starts at once (step 3) |P|P|P|P|P|P|

## 3. Genererer (UJ-1 step 4) and failure

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 3.1 | Wait after 2.5 | Focus is on the `h1` "Lager kort og quiz"; the status goes "Finner nøkkelbegreper …" → "Lager kort …" → "Sjekker kildene …"; the progress bar and text fit |P|P|P|P|P|P|
| 3.2 | Generation done | Notatoversikt opens (step 4); focus is on the `h1` (the Note title) |P|P|P|P|P|P|
| 3.3 | *Run once per column, after section 8:* Tab to the brand link in the top bar, Enter (Start opens), go offline, then 'velg fil' with a **different** reference note | "Feil: Det gikk ikke å lage kort og quiz nå." is shown and focused (not `body`) |P|P|P|P|P|P|
| 3.4 | Tab | 'Prøv igjen' first, then 'Tilbake til start' |P|P|P|P|P|P|
| 3.5 | Still offline, Enter on 'Prøv igjen' | Focus moves to the `h1` "Lager kort og quiz", then to the error message again when it fails |P|P|P|P|P|P|
| 3.6 | Enter on 'Tilbake til start', then **go back online** (Network › *No throttling*; Firefox: untick Work Offline) | Start is back, and focus is not on `body` |P|P|P|P|P|P|

## 4. Notatoversikt (UJ-1 step 5)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 4.1 | Tab from the `h1` (after the skip link and the top bar) | *Desktop:* 'Start runde', 'Eksamen om en time', the Summary Points' "Kilde: Pn", then the source region as **one** Tab stop. *Tabs:* 'Studier' / 'Kilde' first, then the same study-panel order |P|P|P|P|P|P|
| 4.2 | *Desktop:* in the source region, arrow keys or Page Down | The region scrolls; its focus ring is drawn inside the region |P|—|—|P|P|—|
| 4.3 | *Tabs:* Tab to the tabs, → , then Enter | Focus moves to 'Kilde' without switching; Enter switches; the hidden panel is not reachable by Tab |—|P|P|—|—|P|
| 4.4 | Layout | "Klar for eksamen 0 %" and the gap note, 'Start runde' with its hint, long concept names and Passages wrap; no horizontal scroll |P|P|P|P|P|P|
| 4.5 | Mastery chips | Each Key Concept shows the word 'ny', not only a color |P|P|P|P|P|P|

## 5. Flashcards (UJ-1 step 6)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 5.1 | Enter on 'Start runde' | Focus is on the `h1` "Runde 1"; the page title starts "Runde 1 ·"; "Kort 1 av y" is shown beside it |P|P|P|P|P|P|
| 5.2 | Space (with focus still on the `h1`) | The card turns; focus is on the answer; the page does not scroll |P|P|P|P|P|P|
| 5.3 | 2 | The card is marked 'Kunne det'; focus is on the new `h2` "Kort 2 av y" |P|P|P|P|P|P|
| 5.4 | Space, then 1 | Same loop with 'Kunne det ikke'; no Tab needed |P|P|P|P|P|P|
| 5.5 | Tab through a turned card | "Kilde: Pn" in the Quote, 'Kunne det ikke' ("1" hint), 'Kunne det' ("2" hint), 'Forklar enklere'; each shows a focus ring |P|P|P|P|P|P|
| 5.6 | Enter on 'Forklar enklere' | While it waits, "Lager en enklere forklaring …" and the button keep focus; then the simpler text with its Quote is shown and announced |P|P|P|P|P|P|
| 5.7 | Space on a turned card; 1 or 2 on an unturned card | Nothing happens |P|P|P|P|P|P|

## 6. Quiz (UJ-1 step 7)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 6.1 | Mark the last card | Focus is on the `h2` "Spørsmål 1 av y"; the page title starts "Runde 1, quiz" |P|P|P|P|P|P|
| 6.2 | With focus still on the `h2`, press the number of an option you think is **wrong** (if it turns out right, use the next question; section 7 needs one wrong answer) | Focus is on the chosen option; "Feil. Rett svar er X." is announced; the chosen option shows "✗" and the correct one "✓"; then the Quote. The 1–4 hints are gone |P|P|P|P|P|P|
| 6.3 | Press another number | Nothing happens; the answer stays |P|P|P|P|P|P|
| 6.4 | Tab to 'Neste spørsmål', Enter | Focus is on the `h2` "Spørsmål 2 av y" |P|P|P|P|P|P|
| 6.5 | Tab | "Kilde: Pn" under the stem, then options A–D with the hints 1–4; Enter on an option answers it, focus stays on it |P|P|P|P|P|P|
| 6.6 | Answer the rest; Enter on 'Se resultatet' | Resultat opens (step 7) |P|P|P|P|P|P|

## 7. Resultat and reference jump (UJ-1 step 8)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 7.1 | Arrive | Focus is on the `h1` "Resultat"; the page title starts "Resultat ·"; the score "n av m riktige" is read with the `h1` |P|P|P|P|P|P|
| 7.2 | Tab (after the skip link and the top bar) | *Tabs:* the tabs first. Then 'Tilbake til oversikten' → 'Ny runde' → the first row's "Kilde: Pn" |P|P|P|P|P|P|
| 7.3 | Enter on "Kilde: Pn" of the question you got wrong | *Tabs:* 'Kilde' activates. Both: Pn scrolls into view, the Quote has a ring and "Sitat start" / "Sitat slutt" markers (heard in NVDA), focus is on Pn, and "Viser Pn fra resultatet" is shown |P|P|P|P|P|P|
| 7.4 | Esc | Focus is back on the same "Kilde: Pn" (*tabs:* 'Studier' is active again) |P|P|P|P|P|P|
| 7.5 | Jump again, Tab to 'Tilbake til resultatet', Enter | Same result as 7.4 |P|P|P|P|P|P|
| 7.6 | *Tabs:* after a jump, scroll the 'Kilde' panel down | The return control stays at the top and does not cover the highlighted text |—|P|P|—|—|P|

## 8. Next Round (UJ-1 step 9)

| # | Do | Expected | C | C320 | CZ | CF | F | FZ |
|---|---|---|---|---|---|---|---|---|
| 8.1 | Enter on 'Tilbake til oversikten' | Notatoversikt; focus is on the `h1`; the readiness score is above 0 %; missed concepts show 'usikker'; the hint reads "Usikre begreper kommer først." |P|P|P|P|P|P|
| 8.2 | Enter on 'Start runde' | Focus is on the `h1` "Runde 2"; the first card is from a concept marked 'usikker' |P|P|P|P|P|P|
| 8.3 | In Round 2, repeat 7.3–7.4 from a Flashcard and from a Quiz Question | The return control reads "Viser Pn fra kort x" / "… fra spørsmål x"; Esc returns to the same "Kilde: Pn" and the Item is unchanged |P|P|P|P|P|P|

## 9. Non-color cues (forced colors and normal colors)

| # | Check | Expected | C | CF |
|---|---|---|---|---|
| 9.1 | Focus ring on every control above | Visible in both; in forced colors it uses the system highlight color |P|P|
| 9.2 | Quote highlight after a jump | The 2 px ring is visible in forced colors, not just a fill |P|P|
| 9.3 | Quiz feedback | "✓" / "✗" and "Feil. …" carry the result without color |P|P|
| 9.4 | Mastery chips and errors | 'ny' / 'usikker' / 'kan' and "Feil:" are text |P|P|
| 9.5 | Buttons, the progress bar and the tabs | Borders and the active tab are visible in forced colors |P|P|

## 10. NVDA

One pass at desktop width, in its own fresh private window (Setup 2). After 10.1, choose 'Nei takk, vis demo' and a sample in Demovelger: the Demo Round needs no live call. Browser: _.

| # | Do | Expected | P/F |
|---|---|---|---|
| 10.1 | Open the app in a fresh private window | NVDA reads the dialog title and the two sentences of the Consent text; Tab reads each button by name |P|
| 10.2 | On a Flashcard: the `h2`, then 'Snu kortet' | It reads "Kort x av y" and the question; after the reveal it reads the answer |P|
| 10.3 | Answer a Quiz Question (focus mode, or Enter on an option) | It reads the result line ("Riktig." or "Feil. Rett svar er X.") without you moving focus |P|
| 10.4 | Arrive on Resultat | It reads "Resultat" and the score |P|
| 10.5 | Note | Anything confusing (for example extra text read on the 'Mer' menu, `deferred-work.md` › Story 4.4) |P|

## 11. Other flows (keyboard; desktop and 320 px)

Use Chromium. These screens are outside UJ-1 (decision in `spec-5-2-…`).

| # | Do | Expected | C | C320 |
|---|---|---|---|---|
| 11.1 | *320 px:* 'Mer', arrow keys, Esc | The menu opens; arrows move between 'Innstillinger' and the theme toggle; Esc returns focus to 'Mer' |—|P|
| 11.2 | Fresh window: 'Nei takk, vis demo' | Demovelger; focus is on the `h1` "Velg et eksempelnotat"; Enter on a sample starts Genererer |P|P|
| 11.3 | 'Dine notater': Tab along a Note row | Title link (focus ring around the whole row), importance select, 'Arkiver' (at least 44 px) |P|P|
| 11.4 | Importance select: arrow keys to change it | The list re-sorts; focus stays on the same Note's select; the change is announced |P|P|
| 11.5 | Enter on 'Arkiver' | The toast "… er arkivert." with 'Angre'; focus moves to the next row's title. Tab to 'Angre', Enter: the Note is back and focused |P|P|
| 11.6 | Arkiv: 'Gjenopprett' | Focus moves to the next row's 'Gjenopprett' (or the `h1` if the list is now empty) |P|P|
| 11.7 | Arkiv: 'Slett for godt' | The dialog opens with focus on 'Avbryt'; Tab cycles 'Ikke spør igjen' (checkbox), 'Avbryt', 'Slett' and stays inside; Esc returns focus to 'Slett for godt'. Open it again and Enter on 'Slett': focus moves to the next row's 'Gjenopprett' (the previous row's if it was the last; the `h1` if the list is now empty) |P|P|
| 11.8 | Innstillinger: Tab through | Each switch reads its name and state ('På' / 'Av'); Space toggles it; export picker, 'Eksporter', 'Importer fil' are reachable |P|P|
| 11.9 | Notatoversikt: 'Eksamen om en time' | Focus is on the `h1` "Runde n"; "Eksamen om en time: …" is shown under the progress line |P|P|
| 11.10 | Theme toggle (desktop) / in 'Mer' (320 px) | Desktop: an icon button whose accessible name names the target mode ("Bytt til mørk modus" / "Bytt til lys modus"; check in DevTools › Accessibility or NVDA), focus stays on it. 'Mer': the menu item shows that text, and focus returns to 'Mer' |P|P|
| 11.11 | Layout on each screen above | No horizontal scroll; nothing clipped or overlapping |P|P|

## Findings

| # | Row | Column | What happened | Severity | Action (fix PR / GitHub issue) |
|---|---|---|---|---|---|
| O1 | 11.4 | C | Observation, not an F: only one Note existed, so the re-sort after an importance change was not seen; focus stayed on the select. Checked in C320 with two Notes: the list re-sorted and focus stayed on the same Note's select (P) | — | Closed in C320 |

Severity, in the scale of `.docs/qa-log.md`: **high** (serious) blocks a step of UJ-1 for a keyboard or screen-reader user, or hides content at 320 px or 200 %; it needs a fix PR (`fix/5-2-<slug>`) before Story 5.4. **medium** makes a step harder but leaves a way through (wrong focus target, missing announcement). **low** is cosmetic. A medium or low F gets a fix PR or a GitHub issue (DR-7). Each defect goes into `.docs/qa-log.md`.

## Result

- [x] Every cell has P, F or —
- [x] Every F has a fix PR or a GitHub issue linked above; no serious F is open (no F; O1 was an observation, closed in C320)
- [x] README › Dokumentasjon links this checklist with the run date
- Done → set `5-2-manual-keyboard-and-accessibility-check` to `done` in `sprint-status.yaml`
