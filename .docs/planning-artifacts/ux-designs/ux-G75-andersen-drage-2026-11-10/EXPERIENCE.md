---
name: Torsas læringsassistent
status: final
created: 2026-11-10
updated: 2026-12-03
sources:
  - ../../prds/prd-G75-andersen-drage-2026-11-05/prd.md
  - ../../prds/prd-G75-andersen-drage-2026-11-05/addendum.md
---

# Torsas læringsassistent — Experience Spine

Behavior and structure. Visual identity lives in `DESIGN.md`. Requirements, glossary (Note, Key Concept, Item, Quote, Round, Mastery State, Readiness Score, Demo Mode, Consent …) and journeys UJ-1..UJ-3 live in the PRD and are referenced, not restated. Decision trail: `.memlog.md`.

Visual references (illustrations only; **the spines win on conflict**):

- Wireframes (v1, low-fi): [`wireframes/ia-2026-11-10.excalidraw`](wireframes/ia-2026-11-10.excalidraw) (IA map), [`wireframes/flow-uj1-2026-11-10.excalidraw`](wireframes/flow-uj1-2026-11-10.excalidraw) (UJ-1 flow, 9 screens, climax and scanned-PDF edge case).
- Visual directions and key-screen mockups (light mode only): listed in the `DESIGN.md` intro; Key Flows links the mockup for each step. Spine-only, no visual reference: Demovelger, Arkiv, Innstillinger, dark mode (Kveldsmodus).
- Mismatches between these references and the spines: Known drift (last section).

## Foundation

- **Form factor:** web app. Desktop/laptop is primary; every flow must work down to 320px wide viewports (WCAG 1.4.10; PRD NFR-7).
- **UI system:** none named. Component library is deferred to architecture (`bmad-architecture`). `DESIGN.md` is the visual reference; components here are library-agnostic.
- **Language:** UI in Norwegian bokmål (NFR-9); generated content follows the Note's language. The PRD references UI strings by message key (NFR-9); the student sees the Microcopy strings, referenced below by key (for example `err.noKey`).
- **Product name:** "Torsas læringsassistent" (resolves PRD open question 2).
- **Modes:** light 'Lesesal' (Must) / dark 'Kveldsmodus' (Should). Default follows OS `prefers-color-scheme`; a manual toggle overrides it and is remembered in browser storage.
- **Storage:** everything (Notes, Study Sets, Mastery history, settings, Consent) lives in this browser; no account.

## Information Architecture

| # | Surface | Priority | Reached from | Purpose |
|---|---|---|---|---|
| 0 | **Samtykke** (Consent gate, dialog) | Must | First app open, before anything else | FR-5 notice; accept or go to demo |
| 1 | **Start — 'Dine notater'** | Must | App open (after Consent decision); brand link in top bar | List of Notes stored in this browser + 'Last opp fil' / 'Lim inn tekst' / 'Prøv demomodus' |
| 2 | **Demovelger** | Must | 'Prøv demomodus' on Start; 'Nei takk, vis demo' on Consent | Pick a bundled sample note (FR-23) |
| 3 | **Genererer** | Must | Submitting a Note (upload/paste/sample) that is not cached | Progress until Study Set or error (FR-11) |
| 4 | **Notatoversikt** | Must | Note row in 'Dine notater'; end of generation; cache hit (FR-4); 'Tilbake til oversikten' | Readiness Score, Summary Points, Key Concept list with Mastery States, 'Start runde', interrupted-round banner, 'Eksamen om en time' (FR-20, Should) |
| 5 | **Runde: flashcards** | Must | 'Start runde' / 'Ny runde' / 'Fortsett'; 'Eksamen om en time' starts a Panic Round (D-34) | Flashcards one at a time (FR-13) |
| 6 | **Runde: quiz** | Must | After the Round's last Flashcard; a Round with no Quiz Questions returns to Notatoversikt after its last card instead, with no Resultat (D-23) | Quiz Questions one at a time (FR-14) |
| 7 | **Resultat** | Must | After the last Quiz Question | Score; per question: your answer (`result.yours`), correct answer (`result.correct`), Quote; 'Tilbake til oversikten' and 'Ny runde', which starts the next Round (D-24) |
| 8 | **Arkiv** | Should | Link at the bottom of 'Dine notater' | Archived Notes: restore or permanently delete |
| 9 | **Innstillinger** | Must | 'Innstillinger' in top bar (desktop) or 'Mer' menu (mobile), all screens | Consent status and withdraw/accept, storage warning, Demo Mode on/off, keyboard shortcuts on/off, delete-warning toggle, export/import (FR-22, Should) |
| — | **Kildepanel** (source panel) | Must | Beside 4–7 on desktop; 'Kilde' tab on mobile | Extracted Text as Passages P1, P2 …; target of every source reference (FR-12) |
| — | **Top bar** | Must | All screens | Brand · Note name · Readiness Score + not-covered count · theme toggle · 'Innstillinger' (mobile: Component Patterns › Top bar) |
| — | **Error states** | Must | Inline on the surface that caused them | See State Patterns |

**Priority.** *Must* = required by the PRD, plus 'Dine notater'. *Should* = built only after every Must flow works end to end: Arkiv (archive, restore, permanent delete), importance level, and dark mode (Kveldsmodus; light Lesesal ships first); keyboard shortcuts moved here from the core contract (D-1). Panic Mode ('Eksamen om en time') and export/import are Should as well. As delivered, every Should flag in `web/features.ts` is on, so no entry point is hidden. If a Should item is cut, its entry point is hidden, never left dead. **Cutoff: 2026-12-06** — any Should item not working end to end by then is cut and hidden.

**Navigation map**

```
first open ──► Samtykke ──'Jeg forstår, fortsett'──► Start ('Dine notater')
                   └──'Nei takk, vis demo'──► Demovelger   (first-open gate only, D-16)
Start ──upload/paste──► Genererer ──► Notatoversikt          (cache hit skips Genererer)
Start ──row──► Notatoversikt      Start ──'Prøv demomodus'──► Demovelger ──► Genererer/Notatoversikt
Start ──'Arkiv' link──► Arkiv ──restore──► back in 'Dine notater'
Notatoversikt ──'Start runde'──► Runde: flashcards ──► Runde: quiz ──► Resultat ──'Tilbake til oversikten'──► Notatoversikt
Notatoversikt ──'Eksamen om en time'──► Runde: flashcards (Panic Round, D-34)
Runde: flashcards ──last card, no Quiz Questions──► Notatoversikt (no Resultat, D-23)
Resultat ──'Ny runde'──► Runde: flashcards (D-24)
any ──'Innstillinger'──► Innstillinger        any study screen ──source reference──► Kildepanel (scroll + highlight)
```

Back navigation: browser Back and the brand link in the top bar (to 'Dine notater') `[ASSUMPTION]`. Dialogs stack at most one level.

### Page structure

Every route change updates `document.title` and moves focus to the screen's `h1` (`tabindex="-1"`). Format: "{side} · {notat} · Torsas læringsassistent" (Note segment only when a Note is open). Landmarks on every screen: `header` (top bar), `main` (single column, or the study panel on 4–7); on 4–7 also `<aside aria-label="Kilde: {filnavn}">` (source panel). **DOM order is skip link → header → main → aside**: the study panel comes first in DOM and Tab order; CSS keeps the source panel visually left on desktop. The first focusable element is a skip link 'Gå til hovedinnhold' (`skip.link`) targeting the `main` `h1`.

| # | Surface | `document.title` | `h1` | Item / section headings |
|---|---|---|---|---|
| 0 | Samtykke | (unchanged underlying page) | — (dialog `h2` `consent.title`) | — |
| 1 | Start | "Dine notater · Torsas læringsassistent" (`title.notes`, `app.brand`; D-3) | "Dine notater" (`title.notes`); empty: "Dine notater: ingen ennå" (`start.empty`, D-3) | `h2` 'Legg til et notat' (`start.add`, D-27; not shown when empty) |
| 2 | Demovelger | "Velg et eksempelnotat · …" | "Velg et eksempelnotat" | — |
| 3 | Genererer | "Lager kort og quiz · {notat} · …" (renders on `/` in place of Start, no own URL; D-11) | "Lager kort og quiz" (`title.generating`, D-11) | — |
| 4 | Notatoversikt | "{notat} · …" | Note title; under it the Readiness Score, then the start block: 'Start runde' (primary) with 'Eksamen om en time' (secondary, D-34) beside it and the hint `overview.start.hint`, or the banner while a Round is interrupted (D-29), or `err.noConcepts` + 'Prøv igjen' with no covered concept (D-13, D-25) | `h2` 'Sammendrag', 'Nøkkelbegreper' (`overview.summary`, `overview.concepts`; D-13), after the Readiness Score and the start block ('Start runde' and its hint, or the banner) (D-25, D-29) |
| 5 | Runde: flashcards | "Runde {n} · {notat} · …" | "Runde {n}" | `h2` "Kort {x} av {y}" per Item, inline after the `h1` (one line: "Runde {n} · Kort {x} av {y}"). Under the progress line, a review Round shows `round.review` and a Panic Round `panic.start` / `panic.startOne`, also after a reload or 'Fortsett' (D-2, D-34) |
| 6 | Runde: quiz | "Runde {n}, quiz · {notat} · …" | "Runde {n}: quiz" (": quiz" visually hidden; `round.title.quiz`, `round.h1.quiz`; D-22) | `h2` "Spørsmål {x} av {y}" per Item, inline after the `h1` (one line: "Runde {n} · Spørsmål {x} av {y}") |
| 7 | Resultat | "Resultat · {notat} · …" | "Resultat"; the score `result.score` follows as a paragraph, then 'Tilbake til oversikten' (primary) and 'Ny runde' (secondary, `result.next`) (D-23, D-24) | `h2` "Spørsmål {x}" per row |
| 8 | Arkiv | "Arkiv · …" | "Arkiv" | — |
| 9 | Innstillinger | "Innstillinger · …" | "Innstillinger" | `h2` 'Samtykke', 'Studier', 'Lagring', 'Sletting' |
| — | Kildepanel | — | — | `aside` label "Kilde: {filnavn}"; the scroll container is one Tab stop (`tabindex="0"`, `role="region"`, same label); Passages `tabindex="-1"` |

## Voice and Tone

The app speaks like a teacher sitting beside the student: informal bokmål, addresses the student as "du" `[ASSUMPTION]`, short and matter-of-fact (kort og saklig). No exclamation marks or cheerleading `[ASSUMPTION]`. Sentence case (NFR-9).

| Do | Don't |
|---|---|
| "Feil. Rett svar er …" followed by the correct answer and the Quote | "Oops! Feil svar 😕" |
| "Du har en uferdig runde (3 av 8 besvart)" | "Velkommen tilbake! Klar for mer læring?" |
| "Skannede PDF-er støttes ikke" — say what is wrong, then what to do | Raw provider errors or HTTP codes (FR-24) |
| "Demomodus støtter bare eksempelnotatene" | Blaming the student |
| "Klar for eksamen 63 %" + "2 begreper uten verifiserte elementer" | A score without its gap note (FR-19) |
| "Fremgangen din lagres ikke" | Silent data loss |

Correct-answer feedback phrasing: Microcopy (`quiz.correct`, `quiz.wrong`).

## Microcopy (bokmål)

The UI strings for every state, one row per key in `web/i18n/messages.ts`; each string is copied from that file as shipped (Story 5.3b-1). **Status:** rows marked *(approved)* were approved by Tor (memlog 2026-11-12; Global and `start.empty` on 2026-11-22; Samtykke and the drop zone on 2026-11-23; every remaining draft on 2026-11-25, Epic 1 retro action 1; later dates as given); a key split from an approved row keeps that row's approval and names its deviation. Rows marked *(decided)* were fixed by a memlog decision. Rows marked *(implementation key, D-n)* were added during implementation and are recorded in `.docs/deviations.md`; they are not approved Microcopy rows. Rows with no mark take their text from Page structure or the Key Flows and were not separately approved. `{…}` = variable; `[..]` = the inline link or marked value. Strings marked (AT) are for assistive technology only (accessible names, visually hidden text, live-region announcements). Rows are grouped by surface in flow order.

| Key | State / place | Norwegian string |
|---|---|---|
| **Samtykke** | | |
| consent.title | Samtykke, dialog heading *(approved)* (2026-11-23) | "Før du starter" |
| consent.body | Samtykke, up front; {leverandør} = `consent.provider.model` once `/api/status` answers, `consent.provider.fallback` until then (D-4) *(approved)* (2026-11-23) | "Notatet ditt sendes til {leverandør} for å lage kort og quiz. Vil du ikke det, kan du prøve appen med eksempelnotater." |
| consent.more | Samtykke, disclosure link *(approved)* (2026-11-23) | 'Les mer' |
| consent.more.b | Samtykke, behind 'Les mer' (D-4) *(approved)* (2026-11-23) | "OpenRouter sender notatet bare til KI-tjenester som verken lagrer det eller bruker det til trening." |
| consent.more.c | Samtykke, behind 'Les mer' (D-4) *(approved)* (2026-11-23) | "Appen lagrer og logger ikke innholdet i notatene dine." |
| consent.more.d | Samtykke, behind 'Les mer' (D-4) *(approved)* (2026-11-23) | "Notatene og fremgangen din lagres bare i denne nettleseren." |
| consent.more.e | Samtykke, behind 'Les mer' (D-4) *(approved)* (2026-11-23) | "Du kan trekke tilbake samtykket når som helst i Innstillinger." |
| consent.accept | Samtykke, primary button *(approved)* (2026-11-23) | 'Jeg forstår, fortsett' |
| consent.decline | Samtykke, second button; only the first-open gate goes on to Demovelger (D-16) *(approved)* (2026-11-23) | 'Nei takk, vis demo' |
| consent.declined | Start, after declining; `[..]` marks the inline link that opens the Consent dialog (also in Innstillinger) (D-4) *(approved)* (2026-11-23) | "Du har ikke godtatt at notater sendes til {leverandør}. Du kan bruke demomodus, eller [godta nå]." |
| consent.provider.fallback | Samtykke, provider name before `/api/status` answers (D-4) *(approved)* (2026-11-23) | "OpenRouter" |
| consent.provider.model | Samtykke, the `{leverandør}` value once `/api/status` has answered; `{provider}` / `{model}` from the status (D-4) *(implementation key, D-4)* (2026-11-23) | "{provider} (modellen {model})" |
| **Global** | | |
| app.brand | Top bar brand link to 'Dine notater'; last segment of every page title (D-3) *(implementation key, D-3)* (2026-11-22) | "Torsas læringsassistent" |
| skip.link | First Tab stop *(approved)* | 'Gå til hovedinnhold' |
| nav.label | Top-bar navigation, accessible name (AT) (D-3) *(implementation key, D-3)* (2026-11-22) | "Hovedmeny" |
| nav.notes | Reserved shell key for a 'Dine notater' nav link; not rendered, the brand link goes there (D-3) *(implementation key, D-3)* (2026-11-22) | 'Dine notater' |
| nav.settings | Top-bar link to Innstillinger; on mobile an item in 'Mer' (D-3) *(implementation key, D-3)* (2026-11-22) | 'Innstillinger' |
| topbar.more | Mobile top bar, Overflow menu button *(approved)* | 'Mer' |
| theme.toggle.dark | Theme toggle in Lesesal: accessible name (AT) of the desktop icon button; also the visible text of the 'Mer' menu item (D-38). `theme.toggle` split by target mode in Story 4.4 *(approved)* | 'Bytt til mørk modus' |
| theme.toggle.light | Theme toggle in Kveldsmodus, as `theme.toggle.dark` (Story 4.4; menu text D-38) *(approved)* | 'Bytt til lys modus' |
| demo.indicator | Top bar, Demo Mode on; a link to Innstillinger at every width (D-16) *(approved)* | "Demomodus" |
| err.prefix | Before every error message (visible or AT) *(approved)* | "Feil:" |
| **Start** | | |
| title.notes | 'Dine notater', page-title segment and `h1` with stored Notes (D-3) *(implementation key, D-3)* (2026-11-22) | "Dine notater" |
| start.empty | 'Dine notater' empty, the `h1` (`start.empty` split in two, D-3) *(approved)* | "Dine notater: ingen ennå" |
| start.empty.next | Second line under `start.empty`; also under `note.missing` (D-3, D-11) *(approved)* | "Last opp en fil, lim inn tekst eller prøv et eksempelnotat." |
| start.add | 'Dine notater' with Notes, `h2` over the drop zone (Story 3.1, D-27) *(implementation key, D-27)* (2026-11-29) | "Legg til et notat" |
| start.dropzone | Drop zone, first line; `[..]` marks the link-styled part (D-5) *(approved)* (2026-11-23) | "Slipp en fil her eller [velg fil]" |
| start.dropzone.types | Drop zone, accepted types line (D-5) *(approved)* (2026-11-23) | ".txt .md .docx .pdf · maks 10 MB" |
| note.meta | Start and Genererer, Note meta after extraction (`role="status"`); a paste shows the bare title as `{filnavn}` (D-5, D-31) *(approved)* (2026-11-23) | "{filnavn} · {ord} ord · {avsnitt} avsnitt" |
| start.paste.label | Text area under the drop zone, visible label (Story 3.4, D-31) *(implementation key, D-31)* (2026-11-30) | "Lim inn tekst" |
| start.paste.submit | Text area button (D-31) *(approved)* (2026-11-25) | 'Lag kort og quiz' |
| start.demo | Start, link to Demovelger (D-16) *(approved)* (2026-11-25) | 'Prøv demomodus' |
| err.type | Unsupported file type (D-5) *(approved)* (2026-11-23) | "Denne filtypen støttes ikke. Bruk .txt, .md, .docx eller .pdf." |
| err.size | > 10 MB (D-5) *(approved)* (2026-11-23) | "Filen er større enn 10 MB. Velg en mindre fil." |
| err.noText | No readable text in a file (D-5) *(approved)* (2026-11-23) | "Fant ingen tekst i filen. Prøv en annen fil, eller lim inn teksten." |
| err.noText.paste | Empty or whitespace-only paste, at the text area (Story 3.4, D-31) *(approved)* (2026-11-30) | "Feltet er tomt. Lim inn teksten du vil øve på." |
| err.scanned | Scanned PDF *(approved)* (2026-11-23) | "Skannede PDF-er støttes ikke. Bruk en PDF med tekst, eller lim inn teksten." |
| err.unreadable | File could not be read; also a sample file that cannot be fetched (D-5, D-16) *(approved)* (2026-11-23) | "Filen kunne ikke leses. Prøv å lagre den på nytt, eller lim inn teksten." |
| err.tooShort | < 150 words, file or paste (D-5, D-31) *(approved)* (2026-11-23) | "Notatet er for kort. Det trengs minst 150 ord." |
| err.tooLong | > 15 000 words, file or paste (D-5, D-31) *(approved)* (2026-11-23) | "Notatet er for langt. Grensen er 15 000 ord; del det opp." |
| warn.encoding | Encoding fallback (D-5) *(approved)* (2026-11-23) | "Æ, ø og å kan vises feil i dette notatet." |
| err.demoOnly | Own file or text in Demo Mode: validated first, then shown inline at the drop zone / text area (D-12, D-16) *(approved)* (2026-11-25) | "Demomodus støtter bare eksempelnotatene." |
| err.noKey | No API key: on submit at Start, or a Proxy 503 on Genererer with only 'Tilbake til start' (D-12) *(approved)* (2026-11-25) | "Ingen API-nøkkel er satt opp. Bruk demomodus, eller legg inn en nøkkel i .env." |
| **Demovelger** | | |
| title.demo | Demovelger, page-title segment (D-16) *(approved)* (2026-11-25) | "Velg et eksempelnotat" |
| demo.h1 | Demovelger, `h1` (D-16) *(approved)* (2026-11-25) | "Velg et eksempelnotat" |
| demo.lang.nb | Demovelger, a Norwegian sample's language under its title (D-16) *(approved)* (2026-11-25) | "Norsk" |
| demo.lang.en | Demovelger, an English sample's language under its title (D-16) *(approved)* (2026-11-25) | "Engelsk" |
| **Genererer** | | |
| title.generating | Genererer, page-title segment and `h1` (D-11) *(approved)* (2026-11-25) | "Lager kort og quiz" |
| gen.status.concepts | Genererer, `role="status"` step 1, at 0 s (`gen.status` split per step, D-11) *(approved)* (2026-11-25) | "Finner nøkkelbegreper …" |
| gen.status.cards | Genererer, `role="status"` step 2, at 15 s (D-11) *(approved)* (2026-11-25) | "Lager kort …" |
| gen.status.sources | Genererer, `role="status"` step 3, when the response arrives (D-11) *(approved)* (2026-11-25) | "Sjekker kildene …" |
| gen.progress | Time-based progress bar, accessible name (AT) (D-11) *(approved)* (2026-11-25) | "Fremdrift" |
| err.generation | Timeout / 429 / 5xx / network / schema; followed by `gen.retry` and `gen.back` (D-12) *(approved)* (2026-11-25) | "Det gikk ikke å lage kort og quiz nå." |
| gen.retry | Genererer failure, primary action after `err.generation` and `err.tooFewItems` (D-12) *(approved)* (2026-11-25) | 'Prøv igjen' |
| gen.back | Genererer failure, second action; the only one after `err.noKey` (D-11, D-12) *(decided)* | 'Tilbake til start' |
| err.tooFewItems | < 5 Flashcards or Quiz Questions; followed by `gen.retry` and `gen.back` (D-12) *(approved)* (2026-11-25) | "For få kort eller spørsmål kunne knyttes til notatet ditt." |
| **Notatoversikt** | | |
| note.missing | Notatoversikt, Round or Resultat `h1` when the Note, Round or Study Set is not stored (D-11) *(approved)* (2026-11-25) | "Fant ikke notatet" |
| readiness | Readiness Score; `[..]` marks the value, rendered in `<strong>` (`accent-strong`); before the first Round {n} = 0; with zero eligible concepts neither score nor gap note renders (D-28) *(approved)* (2026-11-25) | "Klar for eksamen [{n} %]" |
| readiness.gap | Gap note beside the score, split from `readiness` (D-28) *(approved)* (2026-11-25) | "{k} begreper uten verifiserte elementer" |
| readiness.gapOne | Gap note, singular *(approved)* | "1 begrep uten verifiserte elementer" |
| overview.start | Notatoversikt, primary action, leads the study panel under the score (D-13, D-25) *(approved)* (2026-11-25) | 'Start runde' |
| overview.start.hint | Hint under 'Start runde' (D-13) *(approved)* (2026-11-25) | "Usikre begreper kommer først." |
| panic.button | Notatoversikt, secondary button beside 'Start runde', Panic Mode (D-34) *(implementation key, D-34)* (2026-12-01) | 'Eksamen om en time' |
| err.noConcepts | No eligible concepts, in place of 'Start runde'; followed by `gen.retry` (D-13) *(approved)* (2026-11-25) | "Fant ingen nøkkelbegreper med verifisert kilde, så runden kan ikke starte." |
| banner.label | Interrupted-Round banner, `role="region"` name (AT) (D-29) *(implementation key, D-29)* (2026-11-30) | "Uferdig runde" |
| banner.interrupted | Interrupted-Round banner text; actions `banner.continue` and `result.next` (D-29) *(approved)* (2026-11-25) | "Du har en uferdig runde ({n} av {m} besvart)." |
| banner.continue | Banner, primary action (D-29) *(implementation key, D-29)* (2026-11-30) | 'Fortsett' |
| overview.summary | Notatoversikt, section heading (D-13) *(approved)* (2026-11-25) | "Sammendrag" |
| overview.concepts | Notatoversikt, section heading (D-13) *(approved)* (2026-11-25) | "Nøkkelbegreper" |
| overview.notCovered | Concept with no verified Items (D-13) *(approved)* (2026-11-25) | "ingen verifiserte elementer" |
| mastery.new | Mastery chip before any Round (D-13) *(approved)* (2026-11-25) | "ny" |
| source.ref | Source reference, a `<button>` styled as a link; {id} = "P4" (D-13, D-14) *(approved)* (2026-11-25) | "Kilde: {id}" |
| source.label | Source panel label; {filnavn} = `{title}.{sourceType}`, a paste the bare title (D-13, D-31) *(approved)* (2026-11-25) | "Kilde · {filnavn}" |
| source.aria | `aside` and scroll region name (AT) (D-13) *(approved)* (2026-11-25) | "Kilde: {filnavn}" |
| tabs.study | Mobile tab (D-13) *(approved)* (2026-11-25) | "Studier" |
| tabs.source | Mobile tab (D-13) *(approved)* (2026-11-25) | "Kilde" |
| **Round** | | |
| round.title | Round screen `h1` and page-title segment (D-18) *(implementation key, D-18)* (2026-11-25) | "Runde {n}" |
| round.item.card | Flashcard Item `h2` (D-18) *(implementation key, D-18)* (2026-11-25) | "Kort {x} av {y}" |
| round.review | All concepts known (D-18) *(approved)* (2026-11-25) | "Du kan alle nøkkelbegrepene. Dette er en repetisjonsrunde." |
| panic.start | Round screen start line of a Panic Round, {n} = concept count (D-2, D-34) *(implementation key, D-2, D-34)* (2026-11-21) | "Eksamen om en time: de {n} viktigste begrepene." |
| panic.startOne | As `panic.start`, for a one-concept Panic Round (D-34) *(implementation key, D-34)* (2026-12-01) | "Eksamen om en time: det viktigste begrepet." |
| mastery.shaky | Mastery chip (D-18) *(implementation key, D-18)* (2026-11-25) | "usikker" |
| mastery.known | Mastery chip (D-18) *(implementation key, D-18)* (2026-11-25) | "kan" |
| card.reveal | Flashcard front, reveal button (`card.reveal / marks` split, D-20) *(approved)* (2026-11-25) | 'Snu kortet' |
| card.unknown | Flashcard back, mark 1 (D-20) *(approved)* (2026-11-25) | 'Kunne det ikke' |
| card.known | Flashcard back, mark 2 (D-20) *(approved)* (2026-11-25) | 'Kunne det' |
| kbd.space | Keyboard hint for Space (D-1) *(decided)* | 'Mellomrom' |
| round.title.quiz | Quiz part, page-title segment (D-22) *(implementation key, D-22)* (2026-11-25) | "Runde {n}, quiz" |
| round.h1.quiz | Quiz part, visually hidden after the `h1` "Runde {n}" (D-22) *(implementation key, D-22)* (2026-11-25) | ": quiz" |
| round.item.question | Quiz Item `h2` (D-20, D-22) *(implementation key, D-20)* (2026-11-25) | "Spørsmål {x} av {y}" |
| quiz.correct | Correct answer, then the Quote *(approved)* (2026-11-25) | "Riktig." |
| quiz.wrong | Wrong answer, then the Quote; {svar} = the correct option's letter A–D (D-22) *(approved)* (2026-11-25) | "Feil. Rett svar er {svar}." |
| quiz.next | Advance control (D-22) *(approved)* (2026-11-25) | 'Neste spørsmål' |
| quiz.result | Advance control after the last question (`quiz.next` split, D-22) *(approved)* (2026-11-25) | 'Se resultatet' |
| simpler.button | Explain Simpler button (`simpler.button / fail` split) *(approved)* (2026-11-25) | 'Forklar enklere' |
| simpler.pending | Explain Simpler loading line under the button, `role="status"` (Story 3.6, D-33) *(approved)* (2026-11-30) | "Lager en enklere forklaring …" |
| simpler.fail | Explain Simpler failed, followed by the Item's Quote *(approved)* (2026-11-25) | "Fant ingen enklere forklaring med verifisert kilde. Her er sitatet fra notatet ditt." |
| **Kildepanel** | | |
| quote.start | Before the highlighted Quote (AT) (D-14) *(approved)* (2026-11-25) | "Sitat start" |
| quote.end | After the highlighted Quote (AT) (D-14) *(approved)* (2026-11-25) | "Sitat slutt" |
| return.label | Return control text; {id} = "P4", {kilde} = a `return.from.*` value (`return.label` split per context, D-14) *(approved)* (2026-11-25) | "Viser {id} fra {kilde}" |
| return.hint | Description on the target Passage (AT) (D-14) *(approved)* (2026-11-25) | "Trykk Esc for å gå tilbake." |
| return.from.summary | `{kilde}` from a Summary Point on Notatoversikt (D-14) *(approved)* (2026-11-25) | "sammendraget" |
| return.summary | Return action, Notatoversikt (D-14) *(approved)* (2026-11-25) | 'Tilbake til sammendraget' |
| return.from.card | `{kilde}` from a Flashcard (D-20) *(approved)* (2026-11-25) | "kort {x}" |
| return.card | Return action, Flashcard (D-20) *(approved)* (2026-11-25) | 'Tilbake til kortet' |
| return.from.question | `{kilde}` from a Quiz Question (D-22) *(approved)* (2026-11-25) | "spørsmål {x}" |
| return.question | Return action, Quiz Question (D-22) *(approved)* (2026-11-25) | 'Tilbake til spørsmålet' |
| return.from.result | `{kilde}` from a Resultat row (D-23) *(approved)* (2026-11-25) | "resultatet" |
| return.result | Return action, Resultat (D-23) *(approved)* (2026-11-25) | 'Tilbake til resultatet' |
| **Resultat** | | |
| result.title | Resultat, page-title segment and `h1` (D-23) *(implementation key, D-23)* (2026-11-25) | "Resultat" |
| result.score | Resultat, paragraph after the `h1` (`result.score` row split, D-23) *(approved)* (2026-11-25) | "{n} av {m} riktige" |
| result.back | Resultat, primary action (D-23) *(approved)* (2026-11-25) | 'Tilbake til oversikten' |
| result.next | Resultat, secondary action after 'Tilbake til oversikten'; also the banner's 'Ny runde' (D-24, D-29) *(approved)* (2026-11-26) | 'Ny runde' |
| result.row | Resultat row `h2` (D-23) *(implementation key, D-23)* (2026-11-25) | "Spørsmål {x}" |
| result.yours | Resultat row, the student's answer (D-23) *(approved)* | "Ditt svar:" |
| result.correct | Resultat row, correct answer line, only on missed questions (D-23) *(approved)* | "Rett svar:" |
| **Note rows and Arkiv** | | |
| row.lastPractised.today | Note row meta (`row.lastPractised` split per variant, D-27) *(approved)* | "Sist øvd i dag" |
| row.lastPractised.yesterday | Note row meta (D-27) *(approved)* | "Sist øvd i går" |
| row.lastPractised.days | Note row meta, {n} = calendar days (D-27) *(approved)* | "Sist øvd for {n} dager siden" |
| row.lastPractised.never | Note row meta (D-27) *(approved)* | "Ikke øvd ennå" |
| importance.name | Importance select, accessible name (AT) *(approved)* (2026-11-25) | "Viktighet for {tittel}: {n} (1 er viktigst)" |
| importance.option.1 | Importance select option (D-39); labels from `DESIGN.md` › Importance select *(implementation key, D-39)* (2026-12-02) | "1 – viktigst" |
| importance.option.2 | Importance select option, the default (D-39) *(implementation key, D-39)* (2026-12-02) | "2 – middels" |
| importance.option.3 | Importance select option (D-39) *(implementation key, D-39)* (2026-12-02) | "3 – minst" |
| importance.changed | After a change, visually hidden `role="status"` under the list (AT) (D-39) *(approved)* (2026-11-25) | "{tittel}: viktighet {n}, nå nummer {p} i listen." |
| archive.button | 'Arkiver' icon button, accessible name (AT) *(approved)* (2026-11-25) | "Arkiver {tittel}" |
| archive.toast | Toast after archiving; actions `archive.undo` and `archive.show` *(approved)* (2026-11-25) | "{tittel} er arkivert." |
| archive.undo | Toast action *(approved)* (2026-11-25) | 'Angre' |
| archive.show | Toast action *(approved)* (2026-11-25) | 'Vis arkiv' |
| archive.done | After archiving, polite status *(approved)* (2026-11-25) | "{tittel} er arkivert." |
| restore.done | After restoring, polite status *(approved)* (2026-11-25) | "{tittel} er gjenopprettet." |
| delete.done | After a permanent delete, polite status *(approved)* (2026-11-25) | "{tittel} er slettet." |
| archive.link | Link at the bottom of 'Dine notater' to Arkiv (Flow 4) | 'Arkiv' |
| title.archive | Arkiv, page-title segment and `h1` (Page structure) | "Arkiv" |
| archive.empty | Arkiv empty *(approved)* (2026-11-25) | "Arkivet er tomt. Notater du arkiverer, havner her." |
| archive.restore | Arkiv row action *(approved)* (2026-11-25) | 'Gjenopprett' |
| archive.delete | Arkiv row action *(approved)* (2026-11-25) | 'Slett for godt' |
| delete.confirm | Permanent delete dialog text *(approved)* (2026-11-25) | "Slette {tittel} for godt? Notatet og fremgangen din blir borte." |
| delete.dontAsk | Delete dialog checkbox *(approved)* (2026-11-25) | 'Ikke spør igjen' |
| delete.cancel | Delete dialog, initial focus *(approved)* (2026-11-25) | 'Avbryt' |
| delete.submit | Delete dialog, confirm *(approved)* (2026-11-25) | 'Slett' |
| **Innstillinger** | | |
| title.settings | Innstillinger, page-title segment (D-3) *(implementation key, D-3)* (2026-11-22) | "Innstillinger" |
| settings.h1 | Innstillinger, `h1` (D-3) *(implementation key, D-3)* (2026-11-22) | "Innstillinger" |
| settings.consent.h2 | Innstillinger › Samtykke, section heading (D-4) *(approved)* (2026-11-23) | "Samtykke" |
| settings.consent.on | Innstillinger › Samtykke, accepted *(approved)* (2026-11-23) | "Notatene dine sendes til {leverandør} når du lager kort og quiz." |
| settings.consent.on.action | Innstillinger › Samtykke, button when accepted (D-4) *(approved)* (2026-11-23) | 'Trekk tilbake samtykke' |
| settings.consent.off | Innstillinger › Samtykke, declined *(approved)* (2026-11-23) | "Notatene dine sendes ikke til {leverandør}. Du kan bruke eksempelnotatene." |
| settings.consent.off.action | Innstillinger › Samtykke, button when declined; opens the Consent dialog (D-4) *(approved)* (2026-11-23) | 'Godta at notater sendes' |
| settings.consent.withdrawn | After withdrawing, polite status *(approved)* (2026-11-23) | "Samtykket er trukket tilbake." |
| settings.studies.h2 | Innstillinger › Studier, section heading (D-16) *(approved)* (2026-11-25) | "Studier" |
| settings.demo | Innstillinger › Studier, Demo Mode toggle label (D-16) *(approved)* (2026-11-25) | 'Demomodus' |
| settings.demo.desc | Innstillinger › Studier, Demo Mode description (`settings.demo` split, D-16) *(approved)* (2026-11-25) | "Bruk bare eksempelnotatene, uten kall til {leverandør}." |
| settings.shortcuts | Innstillinger › Studier, shortcuts toggle label (D-1) *(approved)* (2026-11-25) | 'Hurtigtaster' |
| settings.shortcuts.desc | Innstillinger › Studier, shortcuts description (D-1) *(approved)* (2026-11-25) | "Mellomrom snur kortet, 1 og 2 merker det, 1–4 velger svar i quizen." |
| toggle.on | Toggle state text (`toggle.state` split, D-16) *(approved)* (2026-11-25) | 'På' |
| toggle.off | Toggle state text (D-16) *(approved)* (2026-11-25) | 'Av' |
| settings.delete.h2 | Innstillinger › Sletting, section heading (Page structure) | "Sletting" |
| settings.deleteWarning | Innstillinger › Sletting, toggle label *(approved)* (2026-11-25) | 'Spør før notater slettes for godt' |
| **Storage (Innstillinger › Lagring)** | | |
| settings.storage.h2 | Innstillinger › Lagring, section heading (Story 3.7, D-32) *(implementation key, D-32)* (2026-11-30) | "Lagring" |
| storage.warning | First-time notice under the 'Dine notater' `h1`; always in Innstillinger › Lagring (D-32) *(approved)* (2026-11-25) | "Noen nettlesere sletter lagrede data etter en tid, eller når et privat vindu lukkes. Eksporter fremgangen din hvis du vil være sikker." |
| storage.unavailable | Storage full/unavailable: strip under the top bar on every screen, `role="status"` (D-32) *(approved)* (2026-11-25) | "Fremgangen din lagres ikke." |
| storage.reset | Corrupt data: under the 'Dine notater' `h1`, or Notatoversikt's heading (D-32) *(approved)* (2026-11-25) | "Lagrede data kunne ikke leses og er tilbakestilt." |
| export.note.name | Innstillinger › Lagring, Note picker label (Story 4.5, D-37) *(implementation key, D-37)* (2026-12-02) | "Notat" |
| export.button | Innstillinger › Lagring, export button (D-37) *(implementation key, D-37)* (2026-12-02) | 'Eksporter' |
| export.empty | Innstillinger › Lagring, in place of the picker when there is no Note to export (D-37) *(implementation key, D-37)* (2026-12-02) | "Du har ingen notater å eksportere ennå." |
| import.button | Innstillinger › Lagring, import button (D-37) *(implementation key, D-37)* (2026-12-02) | 'Importer fil' |
| import.done | After a valid import, polite status (D-37) *(implementation key, D-37)* (2026-12-02) | "{tittel} er importert." |
| import.invalid | After an invalid file, polite status; nothing written (D-37) *(approved)* (2026-11-25) | "Filen kunne ikke importeres. Fremgangen din er ikke endret." |

## Component Patterns

Behavioral. Visual specs in `DESIGN.md` › Components (same names, same order); `DESIGN.md` › Components › Mockup map shows which key-screen mockup draws each component. Focus rules: Accessibility Floor › Focus management.

| Component | Use | Behavioral rules |
|---|---|---|
| Top bar | All screens | Note name and Readiness Score appear only when a Note is open. Readiness hidden with zero eligible concepts (FR-19). Brand is a link to 'Dine notater'. Demo indicator next to the brand when Demo Mode is on, at every width (D-16). **Mobile:** condensed to brand + Demo indicator + 'Mer' (Overflow menu); Note name, score and gap note move to the Status strip. |
| Status strip | Mobile, top of the 'Studier' tab, screens 4–7 | Holds the Note name, Readiness Score and gap note moved out of the condensed top bar; score and gap note always stay together (FR-19). Readiness hidden with zero eligible concepts, as in the top bar. |
| Demo indicator | Top bar, while Demo Mode is on | `demo.indicator`; a link to Innstillinger, where the 'Demomodus' toggle turns Demo Mode off. Turned on by choosing a sample note in Demovelger. Stays in the top bar at every width, also in the condensed bar, never inside 'Mer' (D-16). |
| Overflow menu ('Mer') | Mobile top bar | Menu button (`aria-haspopup="menu"`, `aria-expanded`). Items: 'Innstillinger', theme toggle (its text names the target mode, `theme.toggle.dark` / `theme.toggle.light`; D-38). Arrow keys move between items, Esc closes and returns focus to 'Mer'. Shortcuts are suppressed while it is open. |
| Skip link | All screens | First Tab stop; 'Gå til hovedinnhold' (`skip.link`) moves focus to the `main` `h1`. |
| Theme toggle | Top bar next to 'Innstillinger'; 'Mer' menu on mobile | One click switches mode; choice persisted; accessible name states the target mode (`theme.toggle.dark` / `theme.toggle.light`), and the 'Mer' menu item shows the same text (D-38). |
| Tabs ('Studier' / 'Kilde') | Mobile, screens 4–7 | ARIA tabs (`tablist` / `tab` / `tabpanel`), arrow keys between tabs, manual activation; the inactive panel is hidden from AT. Source reference activation switches to 'Kilde'. Tab choice resets to 'Studier' on new Item `[ASSUMPTION]`. |
| Button | Everywhere | One primary per view. While its action is pending it is `aria-disabled` and ignores activation (no double submit, NFR-8) but keeps focus. Keyboard hint shown where a shortcut exists and shortcuts are on. |
| Keyboard hint | Buttons with shortcuts | Decorative mirror of the shortcut; Space is shown as 'Mellomrom' (`kbd.space`); hidden from screen readers (shortcut exposed via `aria-keyshortcuts`); hidden when 'Hurtigtaster' is off or the device is touch-only. Shortcuts are a Should feature (Story 4.1), shipped on (D-1). On Quiz options the 1–4 hints show only before the question is answered (D-40). |
| Focus ring | All interactive elements | Appears on keyboard focus (`:focus-visible`), not on mouse click. |
| Source panel | Notatoversikt, Round, Resultat | Always present on desktop, after the study panel in DOM. Labelled `source.label` "Kilde · {filnavn}", where `{filnavn}` is rebuilt as `{title}.{sourceType}` because the Note stores no file name (a paste: the bare title) (D-13, D-31). Scrolls independently; its scroll container is one Tab stop so keyboard users can scroll it. |
| Passage | Source panel | Static text; becomes **active** when targeted by a source reference; programmatically focusable (`tabindex="-1"`), not a Tab stop. |
| Source reference ("Kilde: P4") | Flashcard front and back, Quiz Question, Summary Point, Simpler Explanation, Resultat | A `<button>` styled as a text link, since it runs an action and changes no URL (D-14). Mouse or keyboard activation runs the reference jump (sequence: Interaction Primitives › Reference jump; FR-12). Allowed before reveal/answer (student's choice to peek; confirmed by Tor 2026-11-22). |
| Quote highlight | Source panel | Exactly one at a time; replaced by the next activation. The `<mark>` is bracketed by visually hidden `quote.start` / `quote.end` text, so screen readers hear where the Quote begins and ends inside the Passage. |
| Return control | Top of source panel (desktop) / 'Kilde' tab (mobile) | Appears after every reference jump, both widths (sequence and return: Interaction Primitives › Reference jump). Shows `return.label` "Viser {id} fra {kilde}", where `{kilde}` follows the context: `return.from.card`, `return.from.question`, `return.from.result`, or `return.from.summary` for a Summary Point on Notatoversikt; the action is `return.card` / `return.question` / `return.result` / `return.summary` (D-14, D-20, D-22, D-23). The target Passage carries `return.hint` via `aria-describedby`. On desktop it sits above the scroll region, so it stays visible while the region scrolls; on mobile it is sticky at the top of the 'Kilde' panel. It stays after a return, until the next jump, an Item change or leaving the screen; no timer (D-14). |
| Flashcard | Runde: flashcards | Front: question + source reference only (Quote would give the answer away). 'Snu kortet' (Space) reveals back: answer + Quote + reference. After reveal: 'Kunne det ikke' (1) / 'Kunne det' (2) mark the card and advance to the next one; mark saved immediately and updates Mastery State (FR-13, FR-17). 'Forklar enklere' available on the back `[ASSUMPTION]`. The card is a labeled region (the **Flashcard region**) whose heading is "Kort {x} av {y}". |
| Quote block | Flashcard back, answered Quiz Question, Summary Point, Resultat, Simpler Explanation | Shown without an extra click wherever it appears (FR-12; see Open Items 1 for the Flashcard-front and pre-answer Quiz clarification). |
| Quiz Question | Runde: quiz ([key-quiz](mockups/key-quiz.html), [PNG](mockups/key-quiz.png)) | A labeled region (the **Quiz region**) headed "Spørsmål {x} av {y}"; no card container. Before answering: stem + four options A–D (keys 1–4) + source reference, no Quote. Selecting an option answers (saved immediately, FR-15) and shows feedback inline: correct option, the student's option if wrong (`quiz.wrong`), then the Quote. Feedback is immediate, per question `[ASSUMPTION]`. Answered options become `aria-disabled` but are not styled as disabled: options neither chosen nor correct keep full text contrast, only their border is muted (`DESIGN.md` › Components › Quiz Question). The ✓ / ✗ marks are `aria-hidden`; a polite live line carries the result (D-22). Keyboard hints 1–4 and `aria-keyshortcuts` only on unanswered options (D-40). Advance control `quiz.next`, `quiz.result` after the last question (D-22). 'Forklar enklere' on the answered question (FR-16). |
| Explain Simpler ('Forklar enklere') | Flashcard back, answered Quiz Question | One AI call per press, never automatic. Shows a loading state in place; result is a Simpler Explanation with its Quote + reference, or `simpler.fail` with the Item's Quote (FR-16). In Demo Mode served from Fixtures (FR-23). |
| Round progress | Round screens ([key-flashcards](mockups/key-flashcards.html), [PNG](mockups/key-flashcards.png); [key-quiz](mockups/key-quiz.html), [PNG](mockups/key-quiz.png)) | One shared pattern, one line at the top: "Runde n · Kort x av y" (Flashcards) / "Runde n · Spørsmål x av y" (Quiz), made of the `h1` and the Item `h2` (Information Architecture › Page structure); bar (`aria-hidden`; the text carries the progress information); the current concept's Mastery chip. |
| Resultat row | Resultat, one per Quiz Question | Section headed `h2` "Spørsmål {x}" (Information Architecture › Page structure). Shows the question, the student's answer (`result.yours`), the correct answer (`result.correct`, only on missed questions), the Quote block and its source reference. Read-only; the source reference runs the reference jump with `return.label` filled by `return.from.result` and the action 'Tilbake til resultatet' (`return.result`) (D-23). |
| Mastery chip | Key Concept list, Round | Read-only label 'ny' / 'usikker' / 'kan'. |
| Concept chip | Flashcard, Quiz Question | Read-only Key Concept name of the current Item. |
| Readiness Score | Top bar, Notatoversikt, 'Dine notater' row | Recomputed after every mark/answer; gap note always beside it. Before the first Round it reads "Klar for eksamen 0 %" (`readiness`). |
| Summary Point | Notatoversikt | Text + Quote + source reference. |
| Key Concept list | Notatoversikt | Ordered by Centrality Rank `[ASSUMPTION]`. *Not covered* concepts listed with "ingen verifiserte elementer" (FR-10). |
| Banner (interrupted round) | Notatoversikt, in the start block's slot under the Readiness Score, not above the `h1` as in [key-overview](mockups/key-overview.html) ([PNG](mockups/key-overview.png)) (D-29) | A `role="region"` named `banner.label`. Shown when the Note has an *incomplete* Round (FR-15): its `active` Round with at least one answer, composed from the shown Study Set; with several, the newest wins. An `active` Round with 0 answers shows no banner, and 'Start runde' abandons it (D-29). Text `banner.interrupted`. 'Fortsett' (`banner.continue`) resumes at the first unanswered Item; 'Ny runde' (`result.next`) takes the same start path as 'Start runde': the old Round is abandoned, its answers and Mastery stay, and a new Round is composed. **While the banner shows, 'Start runde' and 'Eksamen om en time' are hidden**; 'Fortsett' is the one primary (D-29, D-34). |
| Note row | 'Dine notater', Arkiv ([key-start](mockups/key-start.html), [PNG](mockups/key-start.png), frame b) | List item (`<ul>`/`<li>`). Shows title, last practiced (`row.lastPractised.today` / `.yesterday` / `.days` / `.never`, local calendar days; D-27), Readiness Score, gap note (only when its count is above 0), importance level. A row whose Study Set is missing or invalid shows only the last-practiced line (D-28). **The title is a real link** to that Note's Notatoversikt, with its hit area stretched over the whole row (no inline expansion). The importance select and the 'Arkiver' button (`archive.button`) are **siblings of the link, not inside it**: separate Tab stops that never open the Note. Tab order per row: title link → importance select → 'Arkiver'. **Arkiv rows** have no link (the row opens nothing); their controls are 'Gjenopprett' / 'Slett for godt'. |
| Importance select | Note row | Student sets 1 (most important) / 2 / 3 (least) per Note; new Notes default to 2. A native `<select>` with options "1 – viktigst" / "2 – middels" / "3 – minst" (`importance.option.1`–`.3`, D-39); the closed select shows the full label (for example "2 – middels"); sibling of the title link (not nested). Accessible name `importance.name`. On change the value is saved, the list re-sorts, focus stays on the same Note's select in its new position, and a visually hidden `role="status"` region under the list announces `importance.changed`, not the archive toast, so a pending 'Angre' is never replaced (D-39). |
| Toast (archive undo) | 'Dine notater', after archiving ([key-start](mockups/key-start.html), [PNG](mockups/key-start.png), frame b) | Bottom center of the viewport. `archive.toast` with 'Angre' (`archive.undo`) and 'Vis arkiv' (`archive.show`); `role="status"`. No timer is specified `[ASSUMPTION]`; it is replaced by the next action's status. |
| Drop zone | Start | Native `<input type="file">` with label, plus drop target. Click or drop one file; validated in-browser before any network call (FR-1, FR-3). Disabled during generation (FR-11). |
| Text area | Start ('Lim inn tekst') | Same rules as a file (FR-2). Submit button `start.paste.submit`. |
| Generation progress | Genererer ([key-generating](mockups/key-generating.html), [PNG](mockups/key-generating.png)) | Shown from submission until Study Set or error (FR-11), on `/` in place of the Start content, with no own URL (D-11). Status line, one `role="status"` text per step, each announced once: `gen.status.concepts` at 0 s, `gen.status.cards` at 15 s, `gen.status.sources` when the response arrives (D-11). One POST reports no progress, so the determinate bar is time-based: a native `<progress>` named `gen.progress` at `min(90, elapsed / 60 s · 90)`, set to 100 just before navigating, with no animated fill (D-11). Note meta `note.meta` (filename · words · Passages). **Error state:** `err.generation` or `err.tooFewItems` with 'Prøv igjen' (`gen.retry`, primary) and 'Tilbake til start' (`gen.back`); a Proxy 503 for a missing key shows `err.noKey` with only 'Tilbake til start' (D-12). |
| Dialog | Consent, permanent delete | Native modal dialog, focus trapped, heading as `h2` (`aria-labelledby`), body via `aria-describedby`; focus returns to trigger on close. Delete dialog: initial focus 'Avbryt', Esc cancels. Consent gate cannot be dismissed without a choice `[ASSUMPTION]`; 'Les mer' is an in-dialog disclosure (`aria-expanded`). Shortcuts are suppressed while any dialog is open. |
| Checkbox | Delete dialog ('Ikke spør igjen') | Native checkbox with a visible `<label>`. Checked + 'Slett' turns the 'Spør før notater slettes for godt' setting off. |
| Toggle (switch) | Innstillinger | A Radix Switch (`button role="switch"`, per the architecture's Radix list), visible label, visible state text (`toggle.on` / `toggle.off`) (D-16). Takes effect immediately, persisted in browser storage; no save button. |
| Settings row | Innstillinger | Label + optional description + one control. Rows (grouped under `h2`): **Samtykke** — status text (`settings.consent.on` / `.off`) and 'Trekk tilbake samtykke' (`settings.consent.on.action`, D-4; secondary button; no confirmation, reversible; announces `settings.consent.withdrawn`) or, when declined, 'Godta at notater sendes' (`settings.consent.off.action`, D-4; opens the Consent dialog, and focus stays in Innstillinger after a decline there, D-16). **Studier** — 'Demomodus' toggle (`settings.demo` label, `settings.demo.desc` description, D-16; turns on when a sample note is chosen in Demovelger; turning it off returns to live generation if Consent is given), 'Hurtigtaster' toggle (`settings.shortcuts` label, `settings.shortcuts.desc` description, default on; Should, Story 4.1, D-1). **Lagring** (`settings.storage.h2`, D-32) — `storage.warning` text; export/import (Should, FR-22; D-37): a Note picker labelled `export.note.name` lists the non-Demo Notes, the non-archived ones first and then the archived ones, each group in `sortNotes` order (last practised, newest first), with no label for the archived group (D-41); 'Eksporter' (`export.button`) downloads that Note's file, named after its title; with no Note to export, `export.empty` replaces the picker and 'Eksporter'. 'Importer fil' (`import.button`) reads a file; a valid file replaces that Note's records with no confirmation and lands the Note in 'Dine notater' (D-41), announced with `import.done`; any failure announces `import.invalid` and writes nothing (D-37). **Sletting** (`settings.delete.h2`) — 'Spør før notater slettes for godt' toggle (`settings.deleteWarning`, default on). |
| Error message | Inline at the source of failure | `err.prefix` + text + next step; retryable errors carry 'Prøv igjen' (`gen.retry`; FR-8, FR-10, FR-11; D-12). On Genererer the error message also offers 'Tilbake til start' (`gen.back`), the only action after `err.noKey` (D-12). Input and gate errors show under the input that was used, drop zone or text area (D-31). Announced via `role="alert"`; field errors tied to the drop zone / text area with `aria-describedby` + `aria-invalid`. |
| Empty state | Any list/screen that can be empty | Headline (the screen's `h1`, for example `start.empty`) + what to do next + actions (FR-11). |

## State Patterns

| State | Surface | Treatment |
|---|---|---|
| First open | App | Consent gate before anything else. |
| Consent declined / withdrawn | Start, Innstillinger | Live generation is off (FR-5). Upload and paste stay operable but never reach the AI provider: input is still validated (FR-3), then rejected with `err.demoOnly` in Demo Mode, otherwise with `consent.declined`. Demo Mode offered. Accept later in Innstillinger ('Godta at notater sendes'), or via the link in `consent.declined` on Start (opens the Consent dialog). |
| Storage warning (first time) | Start, plain text under the 'Dine notater' `h1` (or `start.empty`), not a live region (D-32) | One-time `storage.warning` on the first Start after the Consent decision; after a decline in the first-open gate it waits for the next Start (D-32). Always visible in Innstillinger › Lagring (FR-21). |
| Empty — no Notes | 'Dine notater' | `start.empty` (FR-11). |
| Empty — Arkiv | Arkiv | `archive.empty`. |
| Input rejected | Start, inline at drop zone / text area | Before any AI call (FR-3): `err.type`, `err.size`, `err.noText`, `err.scanned`, `err.unreadable`, `err.tooShort`, `err.tooLong`. Async results (PDF parse) announced and focused. No Genererer, no Consent prompt. |
| Encoding fallback | Start → Notatoversikt | Non-blocking `warn.encoding` (FR-1). |
| Demo-only input | Start in Demo Mode | An own file or text is validated (FR-3) and sent as `mode: "demo"`; the Proxy finds no Fixture and `err.demoOnly` shows inline under the input that was used, on Start, not on Genererer (FR-23; D-16, D-31). |
| No API key | Start, on submit; Genererer | `err.noKey` (FR-24); offer 'Prøv demomodus'. If the Proxy answers 503 during generation (key removed after startup), Genererer shows `err.noKey` with only 'Tilbake til start', no 'Prøv igjen' (D-12). |
| Generating | Genererer | Progress + `gen.status.*` steps (D-11); second upload/paste disabled (FR-11). Times out at 90 s. |
| Generation failed | Genererer | Timeout / 429 / 5xx / network / schema failure after retry → `err.generation` + 'Prøv igjen' (`gen.retry`, primary; D-12) + 'Tilbake til start' (`gen.back`); focus: Accessibility Floor › Focus management (FR-8, FR-11). [key-generating](mockups/key-generating.html) ([PNG](mockups/key-generating.png)), frame b. |
| Too few Items | Genererer → error | Fewer than 5 Flashcards or 5 Quiz Questions survived → `err.tooFewItems` + 'Prøv igjen' + 'Tilbake til start'; focus: Accessibility Floor › Focus management (FR-10). |
| Cache hit | Start → Notatoversikt | Skips Genererer; shows stored Mastery States (FR-4). |
| No eligible concepts | Notatoversikt | No Readiness Score; Round cannot start; `err.noConcepts` + 'Prøv igjen' in place of 'Start runde', which renders Genererer in place from the stored Passages (FR-11, FR-19; D-13). |
| Before first Round | Notatoversikt, top bar | "Klar for eksamen 0 %" + gap note (FR-19). |
| Review round | Round start | `round.review` (FR-18). |
| Panic Mode | Notatoversikt, Round | 'Eksamen om en time' sits beside 'Start runde' and starts a Panic Round: the 10 covered concepts with the best Centrality Rank (all if fewer), shaky → new → known; the Round screen shows `panic.start`. Not offered while the interrupted-Round banner shows or with no covered concept (FR-20; D-34). |
| Interrupted Round | Notatoversikt | `banner.interrupted` with 'Fortsett' / 'Ny runde' (FR-15), only when the active Round has at least one answer (D-29). Reloading a Round's URL also resumes it at its first unanswered Item (D-26). |
| Explain Simpler pending / failed | Flashcard back, Quiz | Inline loading (`simpler.pending` under the button, which is `aria-disabled`; D-33); `simpler.fail` + Item's Quote (FR-16). |
| Shortcuts off | Round screens | Shortcuts are a Should feature, shipped on (D-1). 'Hurtigtaster' off in Innstillinger: Space / 1 / 2 / 1–4 do nothing, keyboard hints hidden; buttons work as usual. |
| Archived / restored / deleted | 'Dine notater', Arkiv | Row removed; `archive.done` / `restore.done` / `delete.done` in a polite status region; focus: Accessibility Floor › Focus management. After archiving, a status toast `archive.toast` (bottom center) with 'Angre' (restores the Note to its place) and 'Vis arkiv'. |
| Storage unavailable/full | Global, persistent: a strip under the top bar on every screen, `role="status"` (D-32) | `storage.unavailable`; app keeps working for the session (FR-21). |
| Corrupt / unknown stored data | Start, plain text under the `h1`; Notatoversikt by URL, as its heading (D-32) | `storage.reset`, safe reset of that Note only (FR-21). |
| Import invalid (Should) | Innstillinger › Lagring | `import.invalid`; existing progress untouched, nothing written (FR-22; D-37). |
| Offline | — | Covered by `err.generation` (network); local study of stored Notes continues `[ASSUMPTION]`. |

## Interaction Primitives

- **Click/tap to act.** Note rows: Component Patterns › Note row.
- **Keyboard (FR-13, NFR-6):** Tab order follows DOM order: skip link → top bar → study panel (`main`) → source panel. Enter/Space activate the focused control natively.
- **Shortcuts (WCAG 2.1.4; Should, Story 4.1, shipped on; D-1):** Flashcard: Space = 'Snu kortet', 1 = 'Kunne det ikke', 2 = 'Kunne det'. Quiz: 1–4 = options A–D. A shortcut fires only when **all** hold: 'Hurtigtaster' is on (Innstillinger, default on); no dialog or menu is open; focus is inside the Flashcard region (for Space/1/2) or the Quiz region (for 1–4); and the focused element is not a button, link, checkbox, text field or other control (it is the Item heading, the revealed answer, or the region itself). Otherwise the key keeps its native behavior. Space on a revealed card and 1/2 before reveal do nothing; 1–4 after answering do nothing, so answered options show no 1–4 hint (D-40). A handled Space never scrolls the page. Because focus lands on the Item heading after every advance, the loop Space → 1/2 → Space works without Tab.
- **Reference jump:** activate "Kilde: Pn" (mouse or keyboard) → on mobile, switch to the 'Kilde' tab first → scroll source panel to Pn, activate Passage, highlight Quote, show the return control, focus the Passage. The return control's text follows the context, including Summary Points on Notatoversikt (Component Patterns › Return control; D-14). Esc in the source panel or the return control goes back to the exact reference that was activated; on mobile this also switches back to 'Studier' at the same Item. Scrolling respects `prefers-reduced-motion` (instant) `[ASSUMPTION]`.
- **Theme toggle:** one click, top bar ('Mer' on mobile).
- **Confirmation policy:** Note Lifecycle (Archive, Delete permanently).
- **Banned:** auto-retrying generation or Explain Simpler; confirmation on reversible actions; showing the Quote on a Flashcard front or before a Quiz answer; modal stacks deeper than one; interactive elements nested inside a link or button.

## Accessibility Floor

Target WCAG 2.1 AA (NFR-6). Visual contrast is in `DESIGN.md` › Colors › Contrast.

- Every flow fully keyboard-operable; UJ-1 tested with the manual keyboard checklist; automated axe check of main screens with no serious/critical violations.
- Visible focus on every control (`{components.focus-ring}`); never removed; inset inside scroll containers.
- **Structure:** page title, `h1` and landmarks per surface (Information Architecture › Page structure); skip link; study panel before source panel in DOM and Tab order.
- **Focus management** (one rule set):
  - *Screen change* (route, including Genererer → Notatoversikt and 'Se resultatet' → Resultat): update `document.title`, focus the `h1`.
  - *Item change* (mark-and-advance, 'Neste spørsmål', last Flashcard → first Quiz Question): focus the new Item's heading `h2` "Kort {x} av {y}" / "Spørsmål {x} av {y}" (`tabindex="-1"`), which also announces it.
  - *Reveal:* focus moves to the back's answer `[ASSUMPTION]`. *Quiz answer:* focus stays on the chosen (now `aria-disabled`) option; feedback announced via `aria-live="polite"`.
  - *Archive / restore / delete:* focus the next row's first control (title link in 'Dine notater', 'Gjenopprett' in Arkiv); if it was the last row, the previous row; if the list is now empty, the list's `h1`. Announce `*.done`. 'Angre' in the archive toast returns focus to the restored Note's title.
  - *Reference jump:* focus the target Passage; return per Interaction Primitives › Reference jump. There is no Shift+Tab return path.
  - *Genererer failure:* focus moves to the error message (`tabindex="-1"`, also `role="alert"`), whose actions are 'Prøv igjen' and 'Tilbake til start'. Too few Items: the same.
  - *Dialogs:* trap focus; on close return it to the trigger (after a delete, to the row rule above).
- **Shortcuts** scoped and switchable (Interaction Primitives › Shortcuts; SC 2.1.4).
- **Quote highlight** perceivable without color (2px ring) and announced to screen readers (`quote.start` / `quote.end`).
- Generation progress and errors announced via live region; errors carry `err.prefix` and are never color-only.
- Mastery, correctness, importance and errors never conveyed by color alone (text labels, ✓/✗, "Feil:").
- Form controls labeled (drop zone, text area, settings toggles, 'Ikke spør igjen'); theme toggle, 'Mer' and icon buttons have accessible names.
- **Truncated titles:** a Note title truncated with an ellipsis (Note rows, top bar; `DESIGN.md` › Typography › Wrapping) keeps the full title as its accessible name and on hover (`title`).
- `lang="nb"` on the UI; generated content language attribute `[OPEN]` (follows Note language).
- **Reflow and zoom:** usable at 320 CSS px wide and at 200% zoom without horizontal scrolling or loss of content (SC 1.4.10, 1.4.4); type in rem; long words wrap (`DESIGN.md` › Typography).
- Touch targets at least 44 × 44px on mobile `[ASSUMPTION]`, including the importance select, 'Arkiver', 'Mer' and the theme toggle.

## Key Flows

### UJ-1 — Sara gets the core of a lecture note the evening before an exam

Sara, second-year student, one evening left, laptop, first visit. Wireframes: [`wireframes/flow-uj1-2026-11-10.excalidraw`](wireframes/flow-uj1-2026-11-10.excalidraw) screens 1–9 (see Known drift 3–5). Key-screen mockups are linked per step.

1. Opens the app. Consent gate: reads the two sentences, presses 'Jeg forstår, fortsett'. (mockup: [key-start](mockups/key-start.html), [PNG](mockups/key-start.png), frame a)
2. Start shows `start.empty` with drop zone, 'Lim inn tekst', 'Prøv demomodus'. (key-start, frame c)
3. Drops `forelesning-7.pdf`. Validated in-browser.
4. Genererer: "Finner nøkkelbegreper …" (`gen.status.concepts`, then `.cards` and `.sources`; D-11), "forelesning-7.pdf · 3 120 ord · 24 avsnitt", under a minute. (mockup: [key-generating](mockups/key-generating.html), [PNG](mockups/key-generating.png), frame a)
5. Notatoversikt: source panel left (P1 …), right: "Klar for eksamen 0 %" with its gap note, then 'Start runde' with its hint and 'Eksamen om en time' beside it, then the summary with Quotes and 8 Key Concepts all 'ny' (order per D-25, D-34).
6. Runde: Flashcard front "Hva skiller 3NF fra 2NF?" + "Kilde: P4". Space reveals the back: answer, Quote, "Kilde: P4". She presses 1 or 2 per card; focus lands on each new card's heading. On one card she presses 'Forklar enklere'. (mockup: [key-flashcards](mockups/key-flashcards.html), [PNG](mockups/key-flashcards.png))
7. Runde: quiz, "Spørsmål 4 av 8", reference "Kilde: P7" under the stem. She answers with 1–4; on a miss: `quiz.wrong` ("Feil. Rett svar er C.") + Quote. (mockup: [key-quiz](mockups/key-quiz.html), [PNG](mockups/key-quiz.png))
8. **Climax — Resultat:** "5 av 8 riktige". On the question she missed she clicks "Kilde: P7"; the source panel scrolls to P7 and rings the exact sentence the question was built from. She sees it is in her own Note, then presses 'Tilbake til resultatet'. Under the score sit 'Tilbake til oversikten' and 'Ny runde' (D-24). (mockup: [key-result](mockups/key-result.html), [PNG](mockups/key-result.png))
9. 'Tilbake til oversikten' → Notatoversikt: "Klar for eksamen 63 %", three concepts 'usikker', 'Start runde' ("Usikre begreper kommer først.").

Failure: her PDF is a scan → after choosing the file, Start shows `err.scanned` inline (key-start, frame d). No generation, no AI call (FR-3). Generation error → `err.generation` + 'Prøv igjen' (D-12) + 'Tilbake til start', focus on the message (key-generating, frame b).

### UJ-2 — Sara comes back the next morning

1. Sara opens the app in the same browser. 'Dine notater' lists `forelesning-7` with "Sist øvd i går" (`row.lastPractised.yesterday`, D-27), Readiness Score, gap note and importance "2 – middels". (mockup: [key-start](mockups/key-start.html), [PNG](mockups/key-start.png), frame b)
2. She clicks the row → Notatoversikt (no AI call). Re-uploading the same file reaches the same place via FR-4.
3. Banner, under the Readiness Score (D-29): "Du har en uferdig runde (5 av 8 besvart)." — she closed the tab mid-quiz yesterday (PRD UJ-2 edge case); answered questions were kept and scored. (mockup: [key-overview](mockups/key-overview.html), [PNG](mockups/key-overview.png))
4. She chooses 'Ny runde' (`result.next`, D-29).
5. **Climax:** the Round holds four concepts (FR-18): her three 'usikker' concepts first, followed by one she already knew; the top bar shows "Klar for eksamen 63 %" (5 of 8 known).

Failure: the browser cleared storage → 'Dine notater' is empty and Sara re-uploads; generation runs again. The Consent decision is kept with the other settings in this browser's storage, so if that is cleared too, the Consent gate shows again.

### UJ-3 — The examiner runs the app from the README

1. The examiner starts the app with one command, no API key.
2. Consent gate appears; the examiner presses 'Nei takk, vis demo', which from the first-open gate goes to Demovelger (D-16) (or accepts and uses 'Prøv demomodus' on Start).
3. Demovelger lists the bundled sample notes; the examiner picks the Norwegian one.
4. Notatoversikt from Fixtures; the full loop runs: Flashcards, Quiz, Resultat, next Round via 'Ny runde' (D-24).
5. **Climax:** a Quote on Resultat is clicked and the Passage highlights, with no network call to the AI provider.
6. The examiner goes back to Start and drops their own file. Upload stays operable after declining (State Patterns › Consent declined / withdrawn); the file is validated, sent as `mode: "demo"` and rejected with `err.demoOnly` inline at the drop zone (D-16). No AI call.

Failure: Demo Mode switched off with no key → `err.noKey` (FR-24).

### Flow 4 — Archive and delete a Note

Sara, after the exam (reusing her as the protagonist is an `[ASSUMPTION]`).

1. In 'Dine notater' she presses 'Arkiver' on the `forelesning-7` row; no dialog. `archive.done` is announced; focus moves on per Accessibility Floor › Focus management.
2. The row is gone; she opens 'Arkiv' via the link at the bottom.
3. She restores it by mistake, archives again, then chooses 'Slett for godt'.
4. **Climax:** `delete.confirm` warns that the Note and its Mastery history will be deleted; focus starts on 'Avbryt'. She ticks 'Ikke spør igjen' and confirms. The Note is gone; `delete.done` is announced.

## Consent & Privacy

First-run gate, shown before anything else on first open (FR-5). Strings: `consent.*`.

- **Up front (1–2 sentences, `consent.body`):** (A) Note content is sent to an external AI provider, named in the text as "OpenRouter (modellen {model})" from `/api/status`, or "OpenRouter" until it answers (`consent.provider.model`, `consent.provider.fallback`; D-4), to create cards and quiz; (F) declining still lets you try the app with demo notes.
- **Behind 'Les mer' (in-dialog disclosure):** (B) the provider does not train on Notes (paid tier); (C) the app's Proxy stores and logs no Note content (NFR-2); (D) Notes and progress are stored only in this browser; (E) Consent can be withdrawn in Innstillinger.
- **Actions:** 'Jeg forstår, fortsett' (primary) → Start. 'Nei takk, vis demo' → Demovelger, live generation off. Only the first-open gate goes to Demovelger; the dialog reopened from `consent.declined` or Innstillinger keeps focus where it was (D-16).
- **Withdraw:** Innstillinger › Samtykke → 'Trekk tilbake samtykke' → same state as declining (FR-5).

## Note Lifecycle

| Action | Where | Rule |
|---|---|---|
| Add | Start | Upload, paste or sample note; same content reconnects to the existing Note (FR-4). |
| Open | 'Dine notater' row | Title link opens Notatoversikt directly. |
| Order | 'Dine notater' | By importance level (1 first); ties broken by last practiced, most recent first, never practised last (an unparseable timestamp sorts as the oldest practised), then by title (`nb` collation), then by Note Hash (D-27). Only the current mode's Notes are listed: Demo Mode on → only sample Notes, off → only own Notes (D-27). |
| Archive | 'Arkiver' button on the row in 'Dine notater' | No confirmation (reversible). Note moves to Arkiv; Mastery history kept. Status toast `archive.toast` with 'Angre' / 'Vis arkiv' (`archive.undo` / `archive.show`). |
| Restore | Arkiv | Note returns to 'Dine notater' with its history. |
| Delete permanently | Arkiv only | Confirmation by default; the warning can be turned off via 'Ikke spør igjen' in the dialog or the 'Spør før notater slettes for godt' setting in Innstillinger. Deletes the Note and its Mastery history. |

## Responsive & Platform

| Width | Behavior |
|---|---|
| Breakpoint | 768px `[ASSUMPTION]` |
| Desktop / laptop | Split: source panel left (visually), study panel right on Notatoversikt, Round and Resultat. Full top bar. Return control at the top of the source panel after a jump. |
| Mobile, down to 320px | Single column ([key-quiz](mockups/key-quiz.html) lower frame: 360px 'Kilde' tab; [directions-4](mockups/directions-4.html) 360px frames, see Known drift 11). Layout, condensed top bar and dialogs: `DESIGN.md` › Layout & Spacing. Source and study become tabs (Component Patterns › Tabs); reference activation switches to 'Kilde' (Interaction Primitives › Reference jump). Settings rows stack label above control. |
| Zoom | `DESIGN.md` › Layout & Spacing › Zoom; Accessibility Floor › Reflow and zoom. |

Responsive web only; no native app. Keyboard hints hidden on touch-only devices `[ASSUMPTION]`.

## Inspiration & Anti-patterns

- **Lifted from Google NotebookLM:** sources side by side with generated output (source panel + study panel). Drives the split layout and FR-12 highlight.
- **Liked, qualities not stated:** 'Logically', 'Open notebook' (assumed open-source NotebookLM alternative) `[OPEN]`.
- **Rejected — direction 2 Fokus:** neutral, airy, sans throughout, indigo accent, soft shadows; closest to NotebookLM in feel. Reason not recorded.
- **Rejected — direction 4 Energi:** playful, thick outlines, hard offset shadows, strong mastery colors ("stress turned into progress and a bit of play"); flagged in the directions as hardest to keep consistent.
- **Rejected — Quote on the Flashcard front / before a Quiz answer:** gives the answer away.
- **Rejected — inline expansion of Note rows:** a row opens Notatoversikt directly.
- **Rejected — confirmation on archive:** archive is reversible.
- **Rejected — cheerleading tone:** teacher voice is short and matter-of-fact.

## Open Items

**[NOTE FOR PRD]** (all seven resolved in the PRD, 2026-11-12)

1. FR-12 "Quote visible without any extra click": clarify for Flashcards (Quote visible once revealed; reference always visible) and Quiz Questions (Quote after answering).
2. The 'Dine notater' start screen is a new surface; the PRD's UJ-2 assumed the student re-uploads the Note.
3. Archive / restore / permanent delete (Arkiv) not in PRD; Mastery history kept on archive, deleted on permanent delete.
4. Importance level (viktighetsnivå 1–3, default 2) is a new Note attribute driving sort order.
5. Consent timing: first open, not first upload; align UJ-1 / FR-5 wording.
6. Product name "Torsas læringsassistent" resolves PRD open question 2.
7. NFR-7 floor: the spine designs for 320px (WCAG 1.4.10); the PRD now says 320px.

The PRD Update run of 2026-11-12 adopted items 1–7 (FR-12, FR-25, FR-26, FR-27, FR-5 and UJ-1, product name, NFR-7 at 320px); the PRD and this spine agree on them.

**Resolved during implementation:** provider name in Consent: "OpenRouter (modellen {model})" (D-4); where Consent is stored: with the settings in this browser's storage (UJ-2 failure path); Note-language `lang` attribute: the UI has `lang="nb"` on `<html>`, and generated content (Flashcards, Quiz Questions, Summary Points, the source panel) carries the Study Set's language, from an allow-list with fallback `und` (D-9).

**[OPEN]**: qualities liked in 'Logically' / 'Open notebook'. Labels, error strings and empty copy are in Microcopy, which matches `web/i18n/messages.ts` (Story 5.3b-1); approvals are marked per row.

**[ASSUMPTION] carried from memlog:** student may open the source reference before reveal/answer (confirmed by Tor 2026-11-22); "du" form; no exclamation marks; ties broken by last practiced (shipped, D-27); stakes (graded IBE160, examiner looks for wireframes) not yet confirmed by Tor.

## Known drift

The v1 wireframes and `directions-4.html` predate these decisions; use the spine. The key-screen mockups were aligned with the spines on 2026-11-12; their known residual drift is items 12 and 13.

1. *IA map numbering:* the map numbers 1 Start, 2 Samtykke, 3 Demovelger … 9 Innstillinger and puts Kildepanel "beside 5–8". The spine numbers 0 Samtykke … 9 Innstillinger, Kildepanel beside 4–7. Cross-reference by name, not number.
2. *IA map content:* no Arkiv surface, no Note-row controls (importance select, 'Arkiver'), no delete-warning or shortcut settings, no first-run Consent gate.
3. *Consent timing and labels (IA map, flow-uj1):* Consent shown at first submission with buttons 'Godta' / 'Bruk demo'. Spine: first-run gate before anything else, 'Jeg forstår, fortsett' / 'Nei takk, vis demo' (`consent.*`).
4. *Consent copy (flow-uj1 screen 2):* "Ingenting lagres hos oss" contradicts Consent point (D) (stored only in this browser). Use `consent.body` and 'Les mer' points A–F (Consent & Privacy).
5. *Readiness before the first Round (flow-uj1 screen 4):* "Klar: –". Spine: "Klar for eksamen 0 %" (FR-19; hidden only with zero eligible concepts).
6. *Product name (directions-4):* "Torsa's". Spine: "Torsas".
7. *Quote on the Flashcard front (directions-4):* spine shows the Quote on the back only, and in the Quiz only after answering.
8. *Reference label (directions-4):* "Se i kilden". Spine: "Kilde: P4".
9. *Active Passage and highlight (directions-4):* tinted Passage with a pale 1px ring. Spine: no tint, 3px `accent` rule, 2px `highlight-ring` (`DESIGN.md` › Colors › Contrast).
10. *Kveldsmodus (directions-4):* sans for Note content, 6px / 10px radii, 1 : 1.2 columns. Spine: serif for Note content in both modes, shared 4px / 6px radii, 1 : 1.15.
11. *Mobile top bar (directions-4, 360px):* full bar. Spine: condensed bar with 'Mer' menu, 320px floor.
12. *Example counts (key-quiz, key-result, key-overview):* "Spørsmål 4 av 9", "6 av 9 riktige" and "5 av 9 besvart" are illustrative counts from before the PRD fixed UJ-1 at 8 Key Concepts. Spine: "Spørsmål 4 av 8", "5 av 8 riktige", "5 av 8 besvart" (Key Flows); the spine wins.
13. *Mockups and wireframes predate the delivered app:* the wireframes and the key-screen mockups are kept unchanged as design history (Tor, 2026-12-03). They show older text and hints, for example "Det var nok feil, rett svar er C." in `key-quiz` where the app shows `quiz.wrong` ("Feil. Rett svar er C."), the 1–4 keyboard hints on answered Quiz options (D-40), the interrupted-round banner above the `h1` in `key-overview` (D-29), no 'Eksamen om en time' in `key-overview` (D-34) and no 'Ny runde' in `key-result` (D-24). The deviations in `.docs/deviations.md` changed the app after them. The delivered app and the README screenshot are what count; this spine and `DESIGN.md` describe them.
