// Every UI string (AD-16, NFR-9). Keys follow EXPERIENCE.md › Microcopy; keys that the
// Microcopy table lacks use the same `surface.item` scheme (spec 1.2, Decisions).
// Later stories add their keys here; components never hard-code visible text.

export const messages = {
  // Global
  "app.brand": "Torsas læringsassistent",
  "skip.link": "Gå til hovedinnhold",
  "topbar.more": "Mer",
  "nav.notes": "Dine notater",
  "nav.settings": "Innstillinger",
  "nav.label": "Hovedmeny",
  // Theme toggle, named after the target mode (Story 4.4; EXPERIENCE.md › Microcopy theme.toggle, approved).
  "theme.toggle.dark": "Bytt til mørk modus",
  "theme.toggle.light": "Bytt til lys modus",
  "err.prefix": "Feil:",
  "err.noKey": "Ingen API-nøkkel er satt opp. Bruk demomodus, eller legg inn en nøkkel i .env.",
  // Top bar pill while Demo Mode is on; a link to Innstillinger (approved, Story 1.14).
  "demo.indicator": "Demomodus",
  // Proxy 404 for mode "demo" with a Note that has no Fixture (EXPERIENCE.md › Microcopy, draft).
  "err.demoOnly": "Demomodus støtter bare eksempelnotatene.",

  // Page titles (document.title = "{side} · {app.brand}")
  "title.notes": "Dine notater",
  "title.settings": "Innstillinger",
  // Genererer: also its h1 (EXPERIENCE.md › Page structure: "Lager kort og quiz · {notat} · …").
  "title.generating": "Lager kort og quiz",
  // Demovelger (Story 1.14, D-16): title and h1 from EXPERIENCE.md › Page structure.
  "title.demo": "Velg et eksempelnotat",

  // Samtykke (Consent dialog). {leverandør} is filled from /api/status (spec 1.3, Decisions).
  "consent.title": "Før du starter",
  "consent.body":
    "Notatet ditt sendes til {leverandør} for å lage kort og quiz. Vil du ikke det, kan du prøve appen med eksempelnotater.",
  "consent.more": "Les mer",
  "consent.more.b": "OpenRouter sender notatet bare til KI-tjenester som verken lagrer det eller bruker det til trening.",
  "consent.more.c": "Appen lagrer og logger ikke innholdet i notatene dine.",
  "consent.more.d": "Notatene og fremgangen din lagres bare i denne nettleseren.",
  "consent.more.e": "Du kan trekke tilbake samtykket når som helst i Innstillinger.",
  "consent.accept": "Jeg forstår, fortsett",
  "consent.decline": "Nei takk, vis demo",
  // [..] marks the inline link that reopens the Consent dialog.
  "consent.declined": "Du har ikke godtatt at notater sendes til {leverandør}. Du kan bruke demomodus, eller [godta nå].",
  "consent.provider.fallback": "OpenRouter",
  // {leverandør} in consent.body once /api/status has answered.
  "consent.provider.model": "{provider} (modellen {model})",

  // Start
  "start.empty": "Dine notater: ingen ennå",
  "start.empty.next": "Last opp en fil, lim inn tekst eller prøv et eksempelnotat.",
  // Drop zone (spec 1.4, Decisions). [..] marks the link-styled part; start.dropzone.types is the second line.
  "start.dropzone": "Slipp en fil her eller [velg fil]",
  "start.dropzone.types": ".txt .md .docx .pdf · maks 10 MB",
  // Paste text area under the drop zone (Story 3.4, D-31): its visible label and its button (approved).
  "start.paste.label": "Lim inn tekst",
  "start.paste.submit": "Lag kort og quiz",
  // Note meta after a successful extraction (role="status"); Story 1.9 reuses it.
  "note.meta": "{filnavn} · {ord} ord · {avsnitt} avsnitt",
  // Link to Demovelger (EXPERIENCE.md › Screen inventory, Story 1.14, D-16).
  "start.demo": "Prøv demomodus",
  // 'Dine notater' with stored Notes (Story 3.1, D-27): the h2 over the drop zone (EXPERIENCE.md › Page structure).
  "start.add": "Legg til et notat",
  // Note row meta (EXPERIENCE.md › Microcopy row.lastPractised, approved; one key per variant, D-27).
  "row.lastPractised.today": "Sist øvd i dag",
  "row.lastPractised.yesterday": "Sist øvd i går",
  "row.lastPractised.days": "Sist øvd for {n} dager siden",
  "row.lastPractised.never": "Ikke øvd ennå",
  // Arkiv (Story 4.3): texts from EXPERIENCE.md › Microcopy (Note rows and Arkiv, approved 2026-11-25) and
  // Page structure (title.archive, the Arkiv h1). archive.link is the link at the bottom of 'Dine notater'
  // (EXPERIENCE.md Flow 4: "'Arkiv' via the link at the bottom"); archive.toast's actions are archive.undo /
  // archive.show; delete.confirm's controls are delete.dontAsk / delete.cancel / delete.submit.
  "title.archive": "Arkiv",
  "archive.link": "Arkiv",
  "archive.button": "Arkiver {tittel}",
  "archive.toast": "{tittel} er arkivert.",
  "archive.undo": "Angre",
  "archive.show": "Vis arkiv",
  "archive.done": "{tittel} er arkivert.",
  "restore.done": "{tittel} er gjenopprettet.",
  "delete.done": "{tittel} er slettet.",
  "archive.empty": "Arkivet er tomt. Notater du arkiverer, havner her.",
  "archive.restore": "Gjenopprett",
  "archive.delete": "Slett for godt",
  "delete.confirm": "Slette {tittel} for godt? Notatet og fremgangen din blir borte.",
  "delete.dontAsk": "Ikke spør igjen",
  "delete.cancel": "Avbryt",
  "delete.submit": "Slett",

  // Importance Level (Story 4.2): importance.name and importance.changed from EXPERIENCE.md › Microcopy
  // (approved 2026-11-25); the option labels from DESIGN.md › Importance select (keys added, D-39).
  "importance.name": "Viktighet for {tittel}: {n} (1 er viktigst)",
  "importance.changed": "{tittel}: viktighet {n}, nå nummer {p} i listen.",
  "importance.option.1": "1 – viktigst",
  "importance.option.2": "2 – middels",
  "importance.option.3": "3 – minst",

  // Demovelger (Story 1.14, D-16). demo.lang.* is each sample note's language, shown under its title.
  "demo.h1": "Velg et eksempelnotat",
  "demo.lang.nb": "Norsk",
  "demo.lang.en": "Engelsk",

  // Input rejected (FR-3), inline at the drop zone or, for a paste, at the text area (Story 3.4)
  "err.type": "Denne filtypen støttes ikke. Bruk .txt, .md, .docx eller .pdf.",
  "err.size": "Filen er større enn 10 MB. Velg en mindre fil.",
  "err.noText": "Fant ingen tekst i filen. Prøv en annen fil, eller lim inn teksten.",
  // Empty or whitespace-only paste (Story 3.4, D-31; Tor 2026-11-30), inline at the text area.
  "err.noText.paste": "Feltet er tomt. Lim inn teksten du vil øve på.",
  "err.scanned": "Skannede PDF-er støttes ikke. Bruk en PDF med tekst, eller lim inn teksten.",
  "err.unreadable": "Filen kunne ikke leses. Prøv å lagre den på nytt, eller lim inn teksten.",
  "err.tooShort": "Notatet er for kort. Det trengs minst 150 ord.",
  "err.tooLong": "Notatet er for langt. Grensen er 15 000 ord; del det opp.",
  "warn.encoding": "Æ, ø og å kan vises feil i dette notatet.",

  // Genererer (draft Microcopy). The 'Prøv igjen' / 'Tilbake til start' buttons are separate keys.
  // gen.status is split into one key per step (D-11); each step is announced once via role="status".
  "gen.status.concepts": "Finner nøkkelbegreper …",
  "gen.status.cards": "Lager kort …",
  "gen.status.sources": "Sjekker kildene …",
  // Accessible name of the time-based progress bar (D-11).
  "gen.progress": "Fremdrift",
  "gen.back": "Tilbake til start",
  // Primary action after err.generation / err.tooFewItems: a fresh request, never automatic (D-12).
  "gen.retry": "Prøv igjen",
  "err.generation": "Det gikk ikke å lage kort og quiz nå.",
  "err.tooFewItems": "For få kort eller spørsmål kunne knyttes til notatet ditt.",

  // Notatoversikt empty state: the Note or its Study Set is missing or invalid in this browser (D-11, Story 1.11).
  "note.missing": "Fant ikke notatet",

  // Notatoversikt (Story 1.11, D-13). {id} is the Passage label "P4"; {filnavn} is "{title}.{sourceType}" (a paste: the bare title, Story 3.4).
  "overview.summary": "Sammendrag",
  "overview.concepts": "Nøkkelbegreper",
  "overview.notCovered": "ingen verifiserte elementer",
  // Readiness Score + gap note (EXPERIENCE.md › Microcopy readiness, approved; D-28). [..] marks the value,
  // rendered in <strong> (accent-strong); `readiness.gap` is split from `readiness` into its own key.
  "readiness": "Klar for eksamen [{n} %]",
  "readiness.gap": "{k} begreper uten verifiserte elementer",
  "readiness.gapOne": "1 begrep uten verifiserte elementer",
  "mastery.new": "ny",
  "source.ref": "Kilde: {id}",
  "source.label": "Kilde · {filnavn}",
  "source.aria": "Kilde: {filnavn}",
  "tabs.study": "Studier",
  "tabs.source": "Kilde",
  // 'Start runde' starts a Round (Story 2.1); the hint says how Rounds are composed (decided by Tor 2026-11-24).
  "overview.start": "Start runde",
  "overview.start.hint": "Usikre begreper kommer først.",
  "err.noConcepts": "Fant ingen nøkkelbegreper med verifisert kilde, så runden kan ikke starte.",
  // Panic Mode (Story 4.6, FR-20). panic.button is the secondary action beside 'Start runde', label from
  // EXPERIENCE.md screen 4 (D-34); panic.start is the Round screen's start line, {n} = concept count (D-2);
  // panic.startOne is its singular for a one-concept Round (Tor, 2026-12-01; D-34).
  "panic.button": "Eksamen om en time",
  "panic.start": "Eksamen om en time: de {n} viktigste begrepene.",
  "panic.startOne": "Eksamen om en time: det viktigste begrepet.",
  // Interrupted Round banner (Story 3.5, D-29): banner.interrupted approved in EXPERIENCE.md › Microcopy
  // 2026-11-25; banner.label names the region, banner.continue is its primary 'Fortsett'. 'Ny runde' is result.next.
  "banner.interrupted": "Du har en uferdig runde ({n} av {m} besvart).",
  "banner.label": "Uferdig runde",
  "banner.continue": "Fortsett",

  // Runde (Story 2.1, D-18; approved by Tor 2026-11-25). round.title is the h1 and the page-title segment;
  // round.review ships with its EXPERIENCE.md text. mastery.* label the Mastery chip (text, never colour alone).
  "round.title": "Runde {n}",
  "round.item.card": "Kort {x} av {y}",
  "round.review": "Du kan alle nøkkelbegrepene. Dette er en repetisjonsrunde.",
  "mastery.shaky": "usikker",
  "mastery.known": "kan",
  // Flashcard (Story 2.2, D-20): texts from EXPERIENCE.md › Microcopy card.reveal / marks and return.label
  // (approved 2026-11-25); round.item.question is the Quiz part's Item h2 (UX-DR15).
  "card.reveal": "Snu kortet",
  "card.unknown": "Kunne det ikke",
  "card.known": "Kunne det",
  "round.item.question": "Spørsmål {x} av {y}",
  "return.from.card": "kort {x}",
  "return.card": "Tilbake til kortet",
  // Quiz (Story 2.3, D-22): texts approved in EXPERIENCE.md › Microcopy 2026-11-25. round.title.quiz is the
  // Quiz part's page-title segment; round.h1.quiz is visually hidden after the h1 "Runde {n}"; {svar} in
  // quiz.wrong is the correct option's letter; quiz.result replaces quiz.next on the last question.
  "round.title.quiz": "Runde {n}, quiz",
  "round.h1.quiz": ": quiz",
  "quiz.correct": "Riktig.",
  "quiz.wrong": "Feil. Rett svar er {svar}.",
  "quiz.next": "Neste spørsmål",
  "quiz.result": "Se resultatet",
  "return.from.question": "spørsmål {x}",
  "return.question": "Tilbake til spørsmålet",
  // Explain Simpler (Story 3.6, FR-16): simpler.button / simpler.fail from EXPERIENCE.md › Microcopy (approved
  // 2026-11-25); simpler.pending is the loading line under the button (D-33, Tor 2026-11-30).
  "simpler.button": "Forklar enklere",
  "simpler.fail": "Fant ingen enklere forklaring med verifisert kilde. Her er sitatet fra notatet ditt.",
  "simpler.pending": "Lager en enklere forklaring …",
  // Resultat (Story 2.4, D-23): texts approved in EXPERIENCE.md › Microcopy 2026-11-25. result.title is the
  // h1 and the page-title segment; result.score ({n} right of {m} questions) and result.back split the
  // result.score row; result.yours / result.correct label the row's answer lines; return.from.result
  // ("Viser {id} fra resultatet") and return.result split the return.label row as D-20 did for the card;
  // result.row is the row h2 from EXPERIENCE.md › Page structure (Resultat).
  "result.title": "Resultat",
  "result.score": "{n} av {m} riktige",
  "result.row": "Spørsmål {x}",
  "result.back": "Tilbake til oversikten",
  // Story 2.5 (D-24): the secondary next-Round action after result.back, text from banner.interrupted's 'Ny runde'.
  "result.next": "Ny runde",
  "result.yours": "Ditt svar:",
  "result.correct": "Rett svar:",
  "return.from.result": "resultatet",
  "return.result": "Tilbake til resultatet",

  // Reference jump (Story 1.12, D-14). quote.* bracket the <mark> for screen readers; {id} is "P4" and
  // {kilde} names where the student came from. Notatoversikt's context decided by Tor 2026-11-24.
  "quote.start": "Sitat start",
  "quote.end": "Sitat slutt",
  "return.label": "Viser {id} fra {kilde}",
  "return.hint": "Trykk Esc for å gå tilbake.",
  "return.from.summary": "sammendraget",
  "return.summary": "Tilbake til sammendraget",

  // Innstillinger
  "settings.h1": "Innstillinger",
  "settings.consent.h2": "Samtykke",
  "settings.consent.on": "Notatene dine sendes til {leverandør} når du lager kort og quiz.",
  "settings.consent.on.action": "Trekk tilbake samtykke",
  "settings.consent.off": "Notatene dine sendes ikke til {leverandør}. Du kan bruke eksempelnotatene.",
  "settings.consent.off.action": "Godta at notater sendes",
  "settings.consent.withdrawn": "Samtykket er trukket tilbake.",
  // Innstillinger › Studier (Story 1.14, D-16; EXPERIENCE.md › Microcopy settings.demo, toggle.state).
  "settings.studies.h2": "Studier",
  "settings.demo": "Demomodus",
  "settings.demo.desc": "Bruk bare eksempelnotatene, uten kall til {leverandør}.",
  // Story 4.1: EXPERIENCE.md › Microcopy settings.shortcuts (approved 2026-11-25) and kbd.space (decided).
  "settings.shortcuts": "Hurtigtaster",
  "settings.shortcuts.desc": "Mellomrom snur kortet, 1 og 2 merker det, 1–4 velger svar i quizen.",
  "kbd.space": "Mellomrom",
  "toggle.on": "På",
  "toggle.off": "Av",
  // Storage (Story 3.7, FR-21; EXPERIENCE.md › Microcopy storage.*, approved). settings.storage.h2: D-32.
  "storage.warning":
    "Noen nettlesere sletter lagrede data etter en tid, eller når et privat vindu lukkes. Eksporter fremgangen din hvis du vil være sikker.",
  "storage.unavailable": "Fremgangen din lagres ikke.",
  "storage.reset": "Lagrede data kunne ikke leses og er tilbakestilt.",
  "settings.storage.h2": "Lagring",
  // Innstillinger › Lagring, export and import (Story 4.5, FR-22). import.invalid: EXPERIENCE.md › Microcopy
  // (approved). The other five approved by Tor 2026-12-02 (D-37).
  "export.note.name": "Notat",
  "export.button": "Eksporter",
  "export.empty": "Du har ingen notater å eksportere ennå.",
  "import.button": "Importer fil",
  "import.done": "{tittel} er importert.",
  "import.invalid": "Filen kunne ikke importeres. Fremgangen din er ikke endret.",
  // Innstillinger › Sletting (Story 4.3): the h2 from EXPERIENCE.md › Page structure, the toggle label from
  // Microcopy settings.deleteWarning (approved 2026-11-25).
  "settings.delete.h2": "Sletting",
  "settings.deleteWarning": "Spør før notater slettes for godt",
} as const;

export type MessageKey = keyof typeof messages;

export function t(key: MessageKey): string {
  return messages[key];
}

/** `t()` with `{name}` placeholders filled from `vars`; unknown placeholders are left as is. */
export function format(key: MessageKey, vars: Record<string, string>): string {
  return t(key).replace(/\{([^{}]+)\}/g, (match, name: string) => (Object.hasOwn(vars, name) ? vars[name] : match));
}

/** A message key with its placeholder values, for a formatted page-title segment ("Runde {n}"). */
export type FormattedMessage = { key: MessageKey; vars: Record<string, string> };

/**
 * EXPERIENCE.md › Page structure: "{side} · Torsas læringsassistent", with an optional Note segment:
 * "{side} · {notat} · …" (Genererer, Runde) or "{notat} · …" (a Note's own screens, titled by the Note).
 * `side` is a key, or a key with values (Story 2.1); `note` is the Note's name as the student gave it.
 */
export function pageTitle(side?: MessageKey | FormattedMessage, note?: string): string {
  const sideText = side === undefined ? null : typeof side === "string" ? t(side) : format(side.key, side.vars);
  return [sideText, note || null, t("app.brand")].filter((part) => part !== null).join(" · ");
}
