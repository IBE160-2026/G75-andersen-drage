"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { checkSendGate, currentSendMode, gateNeedsStatus, type StudySetErrorCode } from "../api/studySet";
import { DEMO_PATH, useAppSettings } from "../components/AppSettings/AppSettings";
import { ButtonLink } from "../components/Button/Button";
import { ConsentDeclinedText, ConsentNotice } from "../components/ConsentNotice/ConsentNotice";
import { DropZone } from "../components/DropZone/DropZone";
import { EmptyState } from "../components/EmptyState/EmptyState";
import { ErrorMessage } from "../components/ErrorMessage/ErrorMessage";
import { Generating } from "../components/Generating/Generating";
import { NoteRow } from "../components/NoteRow/NoteRow";
import { PasteField } from "../components/PasteField/PasteField";
import { Screen, ScreenHeading } from "../components/Screen/Screen";
import { Toast } from "../components/Toast/Toast";
import { isDemoKey, lookupKey } from "../core/ids";
import {
  focusTargetAfterRemoval,
  notesForMode,
  sortNotes,
  sortNotesByImportance,
  type ImportanceLevel,
} from "../core/notesList";
import { readiness } from "../core/readiness";
import { ARCHIVE_PATH, notePath } from "../core/routes";
import type { ExtractedNote } from "../core/types";
import { checkFile, extractInWorker } from "../extract/client";
import { extractPastedText, type ExtractErrorKey, type ExtractResult } from "../extract/text";
import { features } from "../features";
import { format, t } from "../i18n/messages";
import { listNotes, reopenStoredNote, setArchived, setImportanceLevel, type NoteListEntry } from "../storage/db";
import styles from "./page.module.css";

const INPUT_ID = "note-file";
const ERROR_ID = "note-file-error";
const PASTE_ID = "note-paste";
const PASTE_ERROR_ID = "note-paste-error";

/** Which input supplied the Note (Story 3.4): its errors show, and take focus, under that input. */
type Source = "file" | "paste";
type Extracted = { meta: string; noteHash: string; encodingFallback: boolean; note: ExtractedNote; source: Source };
type GateCode = Exclude<StudySetErrorCode, "err.generation">;
/**
 * `field` errors are about the input itself and mark it invalid; gate errors do not (the input is fine).
 * Both show under the input in `source`.
 */
type StartError = { source: Source; seq: number } & ({ key: ExtractErrorKey; field: true } | { key: GateCode; field: false });
type Supplied = Extract<ExtractResult, { ok: true }>;
/** Story 4.3: the toast's status text; `undo` is the archived Note 'Angre' restores (absent after 'Angre'). */
type ToastState = { message: string; undo?: NoteListEntry };

const errorIdFor = (source: Source) => (source === "paste" ? PASTE_ERROR_ID : ERROR_ID);

const number = new Intl.NumberFormat("nb-NO");

// Start — 'Dine notater'. Story 3.1: the stored non-archived Notes of the current mode (Demo Mode on → only
// `demo:` Notes, off → only live ones) as Note rows, newest `lastPractisedAt` first, then 'Legg til et notat'
// (h2) over the drop zone. Without Notes it is the `start.empty` state, with no h2. Nothing renders until
// the list read settles (no empty-state flash; the h1 is focused once, on mount); a failed read shows the
// empty state. Story 3.2: each row's meta adds its Readiness Score and gap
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
// Story 3.4 (FR-2): 'Lim inn tekst' under the drop zone. Pasted text runs the `.txt` pipeline on the main
// thread (`extractPastedText`), then the same lookup → gate → Genererer path (`supply`). Errors show, and
// take focus, under the input that was used; a rejected paste keeps its text. While busy, both inputs are
// aria-disabled and a second file or submit is ignored.
// Story 3.7 (FR-21): Notes of the current mode the list read had to reset (epic-3 retro item 17: a reset in
// the other mode is not announced) show `storage.reset`, and the first Start after the
// Consent decision shows `storage.warning` (then stored as shown; a decline in the dialog waits for the next Start). Both are plain text under the h1 (or under
// `start.empty`): no live region, no Tab stop. The warning stays until Start unmounts.
// Story 4.3 (behind features.archive): each row has 'Arkiver' (no confirmation). On success the row goes,
// focus moves to the next row's title link, else the previous one's, else (list now empty) the empty state's
// h1 (its Screen remounts), and the toast (`role="status"`, the announcement) shows `archive.toast` with
// 'Angre' and 'Vis arkiv'. A failed write changes nothing. 'Angre' restores the Note (it sorts back into
// place), focuses its title and replaces the toast with `restore.done`. The 'Arkiv' link sits at the bottom
// of both branches. The toast (portalled to the body) stays mounted across the two branches, so a change in
// it is announced.
// Story 4.2 (behind features.importance): each row has the importance select; the list is ordered by
// Importance Level (1 first), then last practised. A stored change re-sorts the rows at once, focus stays on
// that Note's select, and a visually hidden polite status (not the toast) announces `importance.changed`. A
// failed write changes nothing. Arkiv and the export list keep the last-practised order.
export default function StartPage() {
  const router = useRouter();
  const { waitForStatus, settings, status: appStatus, markStorageWarningShown } = useAppSettings();
  // null until the IndexedDB list read settles.
  const [stored, setStored] = useState<NoteListEntry[] | null>(null);
  // Epic-3 retro item 17: the Note Hashes the list read reset; only the current mode's count (F1 e).
  const [resetHashes, setResetHashes] = useState<string[]>([]);
  const [warning, setWarning] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  // `seq` remounts the alert for every rejection, so a repeated error is announced and focused again.
  const [error, setError] = useState<StartError | null>(null);
  const [extracted, setExtracted] = useState<Extracted | null>(null);
  const [generating, setGenerating] = useState<Extracted | null>(null);
  // Held here, not in PasteField, so the text survives Genererer replacing the Start content.
  const [pasteText, setPasteText] = useState("");
  // Story 4.3: the archive toast, and the Note Hash whose title link takes focus after the next render.
  const [toast, setToast] = useState<ToastState | null>(null);
  const focusTitle = useRef<string | null>(null);
  // One archive or 'Angre' at a time: focus and the toast assume one removal at a time.
  const archiving = useRef(false);
  // Story 4.2: the visually hidden `importance.changed` announcement and the Note Hash whose select takes focus
  // after the re-sort.
  const [importanceStatus, setImportanceStatus] = useState("");
  const focusImportance = useRef<string | null>(null);
  // Epic-4 retro item 23 (F4): the Note Hashes with a write in flight. Archive, 'Angre' and the level change
  // share it, so while one of them runs on a row the other two do nothing on that row.
  const rowBusy = useRef(new Set<string>());
  // Story 4.2: the latest rendered list, for the announced place after the level write's await.
  const storedRef = useRef(stored);
  storedRef.current = stored;

  useEffect(() => {
    let current = true;
    void listNotes().then((result) => {
      if (!current) return;
      setStored(result.ok ? result.value.entries : []);
      setResetHashes(result.ok ? result.value.reset : []);
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (error) document.getElementById(errorIdFor(error.source))?.focus();
  }, [error]);

  // Story 4.3: after an archive or 'Angre', once the rows have rendered (after a remounted Screen focused its h1).
  useEffect(() => {
    const hash = focusTitle.current;
    if (hash === null) return;
    focusTitle.current = null;
    document.querySelector<HTMLElement>(`[data-row-link="${hash}"]`)?.focus();
  });

  // Story 4.2: after a level change re-sorted the rows, focus stays on (returns to) the same Note's select.
  useEffect(() => {
    const hash = focusImportance.current;
    if (hash === null) return;
    focusImportance.current = null;
    const select = document.querySelector<HTMLElement>(`[data-row-importance="${hash}"]`);
    if (select && document.activeElement !== select) select.focus();
  });

  // Story 3.7: once, on the first Start after the Consent decision: decided before Start opened, or accepted in
  // the dialog over it (declining there leaves for Demovelger, so the warning waits for the next Start).
  const decidedAtMount = useRef(settings.consent !== undefined);
  // Marked only while Start's own content shows (the list has loaded, Genererer is not in its place).
  const startShown = stored !== null && generating === null;
  useEffect(() => {
    if (!startShown || settings.storageWarningShown === true) return;
    if (settings.consent === "accepted" || (decidedAtMount.current && settings.consent !== undefined)) {
      setWarning(true);
      markStorageWarningShown();
    }
  }, [startShown, settings.consent, settings.storageWarningShown, markStorageWarningShown]);

  // Accepting via the inline 'godta nå' link resolves that gate error; the next file goes through.
  useEffect(() => {
    if (settings.consent === "accepted") setError((prev) => (prev?.key === "consent.declined" ? null : prev));
  }, [settings.consent]);

  function reject(key: ExtractErrorKey, source: Source) {
    setError((prev) => ({ key, field: true, source, seq: (prev?.seq ?? 0) + 1 }));
  }

  function block(key: GateCode, source: Source) {
    setError((prev) => ({ key, field: false, source, seq: (prev?.seq ?? 0) + 1 }));
  }

  async function onFile(file: File) {
    if (busyRef.current) return;
    setExtracted(null);
    const problem = checkFile(file);
    if (problem) {
      reject(problem, "file");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    const result = await extractInWorker(file);
    if (!result.ok) {
      busyRef.current = false;
      setBusy(false);
      reject(result.error, "file");
      return;
    }
    await supply(result, "file");
  }

  /** Story 3.4: pasted text, extracted on the main thread (synchronous), then the same path as a file. */
  async function onPaste(text: string) {
    if (busyRef.current) return;
    setExtracted(null);
    const result = extractPastedText(text);
    if (!result.ok) {
      reject(result.error, "paste");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    await supply(result, "paste");
  }

  /** After a successful extraction (busy already set): the Note meta, the cache lookup, the gate, Genererer. */
  async function supply(result: Supplied, source: Source) {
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
      source,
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
      block(gate.code, source);
      return;
    }
    setError(null);
    // The drop zone is gone while Genererer shows; busyRef keeps a late pick or drop from starting another.
    busyRef.current = true;
    // Story 4.3: the archive toast ends with Start's content, so 'Angre' does not come back after Genererer.
    setToast(null);
    setGenerating(next);
  }

  /** The input was fine, but Demo Mode only serves the sample notes: back to Start, meta kept, error inline. */
  function rejectedInDemo(code: "err.demoOnly") {
    const source = generating?.source ?? "file";
    busyRef.current = false;
    setGenerating(null);
    block(code, source);
  }

  /** Story 4.3: archives the Note; `shown` is the displayed rows' Note Hashes, in order, before the removal. */
  async function archive(entry: NoteListEntry, shown: string[]) {
    const hash = entry.note.noteHash;
    if (archiving.current || rowBusy.current.has(hash)) return;
    archiving.current = true;
    rowBusy.current.add(hash);
    const result = await setArchived(hash, true);
    archiving.current = false;
    rowBusy.current.delete(hash);
    if (!result.ok) return;
    focusTitle.current = focusTargetAfterRemoval(shown, hash);
    setStored((prev) => prev?.filter((e) => e.note.noteHash !== hash) ?? prev);
    setToast({ message: format("archive.toast", { tittel: entry.note.title }), undo: entry });
  }

  /**
   * Story 4.3: 'Angre' in the toast: the Note back in the list, its title focused, `restore.done` in the toast.
   * F4: the row comes back with the level stored at restore time, not the one captured at archive time.
   */
  async function undoArchive(entry: NoteListEntry) {
    const hash = entry.note.noteHash;
    if (archiving.current || rowBusy.current.has(hash)) return;
    archiving.current = true;
    rowBusy.current.add(hash);
    const result = await setArchived(hash, false);
    archiving.current = false;
    rowBusy.current.delete(hash);
    if (!result.ok) return;
    focusTitle.current = hash;
    const restored: NoteListEntry = { ...entry, note: result.value };
    setStored((prev) => (prev ? [...prev.filter((e) => e.note.noteHash !== hash), restored] : prev));
    setToast({ message: format("restore.done", { tittel: entry.note.title }) });
  }

  /**
   * Story 4.2: stores the Note's level; on success the list re-sorts, the select keeps focus and
   * `importance.changed` gives the Note's new 1-based place among the shown rows. A failed write changes nothing.
   * F4: nothing while the row has a write in flight; no announcement when the row is no longer listed.
   */
  async function changeImportance(entry: NoteListEntry, level: ImportanceLevel) {
    const hash = entry.note.noteHash;
    if (rowBusy.current.has(hash)) return;
    rowBusy.current.add(hash);
    const result = await setImportanceLevel(hash, level);
    rowBusy.current.delete(hash);
    if (!result.ok) return;
    // A pure functional update, so an archive or 'Angre' that landed during the write is kept; the announced
    // place is read from the latest rendered list with the same change applied.
    const withLevel = (list: NoteListEntry[]) =>
      list.map((e) => (e.note.noteHash === hash ? { ...e, note: { ...e.note, importanceLevel: level } } : e));
    setStored((prev) => (prev ? withLevel(prev) : prev));
    // Level writes on other rows may resolve before the next render: keep the ref current for the next one.
    storedRef.current = storedRef.current ? withLevel(storedRef.current) : storedRef.current;
    const order = sortNotesByImportance(notesForMode((storedRef.current ?? []).map((e) => e.note), settings.demoMode === true));
    const place = order.findIndex((note) => note.noteHash === hash) + 1;
    if (place === 0) return;
    setImportanceStatus(format("importance.changed", { tittel: entry.note.title, n: String(level), p: String(place) }));
    focusImportance.current = hash;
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

  // Story 4.2: with features.importance on, Importance Level first (1 first), then last practised.
  const sortList = features.importance ? sortNotesByImportance : sortNotes;
  const notes = sortList(notesForMode(stored.map((e) => e.note), settings.demoMode === true));
  const entries = new Map(stored.map((e) => [e.note.noteHash, e]));
  const resetCount = resetHashes.filter((hash) => isDemoKey(hash) === (settings.demoMode === true)).length;
  const now = new Date();
  const fieldError = (source: Source) => (error?.field && error.source === source ? errorIdFor(source) : undefined);
  const errorAt = (source: Source) =>
    error?.source === source ? (
      <ErrorMessage
        key={error.seq}
        id={errorIdFor(source)}
        text={error.key === "consent.declined" ? <ConsentDeclinedText /> : t(error.key)}
      />
    ) : null;
  const notices =
    resetCount > 0 || warning ? (
      <div className={styles.notices}>
        {resetCount > 0 ? <p>{t("storage.reset")}</p> : null}
        {warning ? <p>{t("storage.warning")}</p> : null}
      </div>
    ) : null;
  const add = (
    <>
      <div className={styles.upload}>
        <DropZone id={INPUT_ID} busy={busy} errorId={fieldError("file")} onFile={onFile} />
        {errorAt("file")}
        <PasteField
          id={PASTE_ID}
          value={pasteText}
          busy={busy}
          errorId={fieldError("paste")}
          onChange={setPasteText}
          onSubmit={(text) => void onPaste(text)}
        />
        {errorAt("paste")}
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

  // Story 4.3: the 'Arkiv' link at the bottom; while the toast shows, room is left under it for the toast.
  const archiveLink = features.archive ? (
    <div className={toast ? `${styles.archiveLink} ${styles.toastRoom}` : styles.archiveLink}>
      <ButtonLink href={ARCHIVE_PATH} variant="ghost">
        {t("archive.link")}
      </ButtonLink>
    </div>
  ) : null;
  const undo = toast?.undo;
  // Portalled to the body: it is fixed to the viewport, and main keeps a single status region (the Note meta).
  const toastRegion = features.archive
    ? createPortal(
        <Toast
          message={toast?.message ?? null}
          onUndo={undo ? () => void undoArchive(undo) : undefined}
          showHref={undo ? ARCHIVE_PATH : undefined}
        />,
        document.body,
      )
    : null;

  if (notes.length === 0) {
    return (
      <>
        <Screen key="empty" title="title.notes">
          <EmptyState heading={t("start.empty")} next={t("start.empty.next")} />
          {notices}
          {add}
          {archiveLink}
        </Screen>
        {toastRegion}
      </>
    );
  }

  const shown = notes.map((note) => note.noteHash);
  return (
    <>
      {/* Keyed per branch: should the list empty or fill while Start is open, the new h1 is focused as on a mount. */}
      <Screen key="notes" title="title.notes">
        <ScreenHeading>{t("title.notes")}</ScreenHeading>
        {notices}
        <ul className={styles.rows}>
          {notes.map((note) => {
            const entry = entries.get(note.noteHash);
            const score = entry?.concepts ? readiness(entry.concepts, entry.progress) : null;
            return (
              <NoteRow
                key={note.noteHash}
                note={note}
                now={now}
                readiness={score}
                onArchive={features.archive && entry ? () => void archive(entry, shown) : undefined}
                onImportanceChange={
                  features.importance && entry ? (level) => void changeImportance(entry, level) : undefined
                }
              />
            );
          })}
        </ul>
        {features.importance ? (
          <div role="status" className="visually-hidden">
            {importanceStatus}
          </div>
        ) : null}
        <section className={styles.add}>
          <h2 className={styles.h2}>{t("start.add")}</h2>
          {add}
        </section>
        {archiveLink}
      </Screen>
      {toastRegion}
    </>
  );
}
