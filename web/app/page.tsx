"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkSendGate, currentSendMode, gateNeedsStatus, type StudySetErrorCode } from "../api/studySet";
import { DEMO_PATH, useAppSettings } from "../components/AppSettings/AppSettings";
import { ButtonLink } from "../components/Button/Button";
import { ConsentDeclinedText, ConsentNotice } from "../components/ConsentNotice/ConsentNotice";
import { DropZone } from "../components/DropZone/DropZone";
import { EmptyState } from "../components/EmptyState/EmptyState";
import { ErrorMessage } from "../components/ErrorMessage/ErrorMessage";
import { Generating } from "../components/Generating/Generating";
import { NoteRow } from "../components/NoteRow/NoteRow";
import { Screen, ScreenHeading } from "../components/Screen/Screen";
import { lookupKey } from "../core/ids";
import { notesForMode, sortNotes } from "../core/notesList";
import { readiness } from "../core/readiness";
import { notePath } from "../core/routes";
import type { ExtractedNote } from "../core/types";
import { checkFile, extractInWorker } from "../extract/client";
import type { ExtractErrorKey } from "../extract/text";
import { format, t } from "../i18n/messages";
import { listNotes, reopenStoredNote, type NoteListEntry } from "../storage/db";
import styles from "./page.module.css";

const INPUT_ID = "note-file";
const ERROR_ID = "note-file-error";

type Extracted = { meta: string; noteHash: string; encodingFallback: boolean; note: ExtractedNote };
type GateCode = Exclude<StudySetErrorCode, "err.generation">;
/** `field` errors are about the file itself and mark the input invalid; gate errors do not (the file is fine). */
type StartError = { key: ExtractErrorKey; field: true; seq: number } | { key: GateCode; field: false; seq: number };

const number = new Intl.NumberFormat("nb-NO");

// Start — 'Dine notater'. Story 3.1: the stored non-archived Notes of the current mode (Demo Mode on → only
// `demo:` Notes, off → only live ones) as Note rows, newest `lastPractisedAt` first, then 'Legg til et notat'
// (h2) over the drop zone. Without Notes it is the `start.empty` state, with no h2. Nothing renders until
// the list read settles (no empty-state flash; the h1 is focused once, on mount); a failed read shows the
// empty state (storage errors are Story 3.7). Story 3.2: each row's meta adds its Readiness Score and gap
// note, computed here from the entry's Study Set concepts and progress rows (none without a readable set).
// A file is checked (type, size) on the main thread, then extracted in a Web Worker (Story 1.4).
// Story 1.9: after a successful extraction the send gate runs (AD-20). If it blocks, its code is shown
// inline at the drop zone and the Note meta stays; if it passes, Genererer replaces the Start content.
// After declining Consent, consent.declined is shown with a link that reopens the dialog.
// Story 1.14: 'Prøv demomodus' links to Demovelger. In Demo Mode an own file passes FR-3 and the gate,
// and the Proxy's 404 comes back through Genererer's `onRejected` as `err.demoOnly`, inline at the drop zone.
// Story 3.3 (FR-4): after extraction and before the gate, the stored Note is looked up (live: Note Hash +
// the status's cache key; Demo: `demo:{noteHash}`, any key). A hit opens Notatoversikt with no request,
// no Consent and no key needed, and un-archives the Note; the drop zone stays busy until the route changes.
// A miss (or a storage failure, or a live lookup without a status) goes through the gate as before.
export default function StartPage() {
  const router = useRouter();
  const { waitForStatus, settings, status: appStatus } = useAppSettings();
  // null until the IndexedDB list read settles.
  const [stored, setStored] = useState<NoteListEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // `seq` remounts the alert for every rejection, so a repeated error is announced and focused again.
  const [error, setError] = useState<StartError | null>(null);
  const [extracted, setExtracted] = useState<Extracted | null>(null);
  const [generating, setGenerating] = useState<Extracted | null>(null);

  useEffect(() => {
    let current = true;
    void listNotes().then((result) => {
      if (current) setStored(result.ok ? result.value : []);
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (error) document.getElementById(ERROR_ID)?.focus();
  }, [error]);

  // Accepting via the inline 'godta nå' link resolves that gate error; the next file goes through.
  useEffect(() => {
    if (settings.consent === "accepted") setError((prev) => (prev?.key === "consent.declined" ? null : prev));
  }, [settings.consent]);

  function reject(key: ExtractErrorKey) {
    setError((prev) => ({ key, field: true, seq: (prev?.seq ?? 0) + 1 }));
  }

  function block(key: GateCode) {
    setError((prev) => ({ key, field: false, seq: (prev?.seq ?? 0) + 1 }));
  }

  async function onFile(file: File) {
    if (busyRef.current) return;
    setExtracted(null);
    const problem = checkFile(file);
    if (problem) {
      reject(problem);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    const result = await extractInWorker(file);
    if (!result.ok) {
      busyRef.current = false;
      setBusy(false);
      reject(result.error);
      return;
    }
    const { note } = result;
    const next: Extracted = {
      meta: format("note.meta", {
        filnavn: note.fileName,
        ord: number.format(note.wordCount),
        avsnitt: number.format(note.passages.length),
      }),
      noteHash: result.noteHash,
      encodingFallback: note.encodingFallback,
      note,
    };
    setExtracted(next);
    // The lookup and the gate need the settled /api/status (Epic 1 retrospective R5): a drop before it
    // answers waits here with the Note meta shown and the drop zone still busy, so a second drop is
    // ignored, instead of reporting err.noKey for a configured key. Only a live send with Consent accepted
    // waits. Without Consent the gate must answer at once (an unreachable Proxy would hold it ~17 s), so
    // the lookup uses the status if it has already answered; one not yet answered is simply no hit.
    const mode = currentSendMode();
    const status = gateNeedsStatus() ? await waitForStatus() : mode === "live" ? appStatus : null;
    const key = lookupKey(result.noteHash, mode, status);
    if (key) {
      const hit = await reopenStoredNote(key.noteKey, key.cacheKey);
      if (hit.ok && hit.value) {
        // busyRef and busy stay set: Start unmounts on the route change.
        router.push(notePath(key.noteKey));
        return;
      }
    }
    busyRef.current = false;
    setBusy(false);
    const gate = checkSendGate(status);
    if (!gate.ok) {
      block(gate.code);
      return;
    }
    setError(null);
    // The drop zone is gone while Genererer shows; busyRef keeps a late pick or drop from starting another.
    busyRef.current = true;
    setGenerating(next);
  }

  /** The file was fine, but Demo Mode only serves the sample notes: back to Start, meta kept, error inline. */
  function rejectedInDemo(code: "err.demoOnly") {
    busyRef.current = false;
    setGenerating(null);
    block(code);
  }

  function backToStart() {
    busyRef.current = false;
    setGenerating(null);
    setExtracted(null);
    setError(null);
  }

  if (generating) {
    return (
      <Generating
        key={generating.noteHash}
        note={generating.note}
        noteHash={generating.noteHash}
        meta={generating.meta}
        onBack={backToStart}
        onRejected={rejectedInDemo}
      />
    );
  }

  if (stored === null) return null;

  const notes = sortNotes(notesForMode(stored.map((e) => e.note), settings.demoMode === true));
  const entries = new Map(stored.map((e) => [e.note.noteHash, e]));
  const now = new Date();
  const fieldError = error?.field ? ERROR_ID : undefined;
  const add = (
    <>
      <div className={styles.upload}>
        <DropZone id={INPUT_ID} busy={busy} errorId={fieldError} onFile={onFile} />
        {error ? (
          <ErrorMessage
            key={error.seq}
            id={ERROR_ID}
            text={error.key === "consent.declined" ? <ConsentDeclinedText /> : t(error.key)}
          />
        ) : null}
        <div role="status" className={styles.status} data-note-hash={extracted?.noteHash}>
          {extracted ? <p>{extracted.meta}</p> : null}
          {extracted?.encodingFallback ? <p>{t("warn.encoding")}</p> : null}
        </div>
      </div>
      <div>
        <ButtonLink href={DEMO_PATH} variant="secondary">
          {t("start.demo")}
        </ButtonLink>
      </div>
      {error?.key === "consent.declined" ? null : <ConsentNotice />}
    </>
  );

  if (notes.length === 0) {
    return (
      <Screen key="empty" title="title.notes">
        <EmptyState heading={t("start.empty")} next={t("start.empty.next")} />
        {add}
      </Screen>
    );
  }

  return (
    // Keyed per branch: should the list empty or fill while Start is open, the new h1 is focused as on a mount.
    <Screen key="notes" title="title.notes">
      <ScreenHeading>{t("title.notes")}</ScreenHeading>
      <ul className={styles.rows}>
        {notes.map((note) => {
          const entry = entries.get(note.noteHash);
          const score = entry?.concepts ? readiness(entry.concepts, entry.progress) : null;
          return <NoteRow key={note.noteHash} note={note} now={now} readiness={score} />;
        })}
      </ul>
      <section className={styles.add}>
        <h2 className={styles.h2}>{t("start.add")}</h2>
        {add}
      </section>
    </Screen>
  );
}
