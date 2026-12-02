"use client";

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { buildExport, exportFileName } from "../../core/exportFile";
import { isDemoKey } from "../../core/ids";
import { sortNotes } from "../../core/notesList";
import { features } from "../../features";
import { format, t } from "../../i18n/messages";
import { exportNote, importNote, listNotes, type NoteListEntry, type NoteRecord, parseImportFile } from "../../storage/db";
import { Button } from "../Button/Button";
import demoStyles from "../DemoSettings/DemoSettings.module.css";
import { downloadFile } from "./download";
import styles from "./StorageSettings.module.css";

/**
 * Innstillinger › Lagring (Story 3.7, FR-21, UX-DR32): `storage.warning`, always shown here (Start shows it
 * once). Story 4.5 (FR-22): with `features.exportImport`, export and import follow it; with the flag off the
 * section is the warning alone. Reuses the Studier section's styles so the sections look alike.
 */
export function StorageSettings() {
  return (
    <section className={demoStyles.section} aria-labelledby="settings-storage">
      <h2 id="settings-storage" className={demoStyles.heading}>
        {t("settings.storage.h2")}
      </h2>
      <p>{t("storage.warning")}</p>
      {features.exportImport ? <ExportImport /> : null}
    </section>
  );
}

const SELECT_ID = "settings-export-note";

/**
 * The non-Demo Notes: the non-archived ones first, then the archived ones (D-41), each group in the order of
 * 'Dine notater' (`sortNotes`); null while loading, [] when unreadable.
 */
function useExportableNotes(): [NoteRecord[] | null, () => void] {
  const [notes, setNotes] = useState<NoteRecord[] | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    void listNotes().then((result) => {
      if (!current) return;
      if (!result.ok) {
        setNotes([]);
        return;
      }
      const live = (list: NoteListEntry[]) => list.map((entry) => entry.note).filter((note) => !isDemoKey(note.noteHash));
      setNotes([...sortNotes(live(result.value.entries)), ...sortNotes(live(result.value.archived))]);
    });
    return () => {
      current = false;
    };
  }, [version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return [notes, reload];
}

/**
 * Story 4.5: a Note picker with 'Eksporter' (one Note's records as `torsa-export` JSON, named after its
 * title), or `export.empty` when there is no Note; then 'Importer fil', which opens the file chooser. A valid
 * file replaces that Note's records without a confirmation (Tor, 2026-12-02); the polite status announces
 * `import.done` or `import.invalid`. No Proxy call either way.
 */
function ExportImport() {
  const [notes, reload] = useExportableNotes();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const chosen = notes?.find((note) => note.noteHash === selected) ?? notes?.[0] ?? null;

  async function onExport() {
    if (!chosen || busy) return;
    setStatus("");
    const result = await exportNote(chosen.noteHash);
    if (!result.ok) return;
    downloadFile(exportFileName(result.value.note.title), JSON.stringify(buildExport(result.value), null, 2));
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Reset so choosing the same file again fires change again.
    input.value = "";
    if (!file || busy) return;
    setBusy(true);
    setStatus("");
    try {
      let text: string;
      try {
        text = await file.text();
      } catch {
        setStatus(t("import.invalid"));
        return;
      }
      const parsed = parseImportFile(text);
      const written = parsed.ok ? await importNote(parsed.records) : null;
      if (!parsed.ok || !written?.ok) {
        setStatus(t("import.invalid"));
        return;
      }
      setSelected(parsed.records.note.noteHash);
      setStatus(format("import.done", { tittel: parsed.records.note.title }));
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {notes === null ? null : chosen ? (
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={SELECT_ID} className={styles.label}>
              {t("export.note.name")}
            </label>
            <select
              id={SELECT_ID}
              className={styles.select}
              value={chosen.noteHash}
              onChange={(event) => setSelected(event.currentTarget.value)}
            >
              {notes.map((note) => (
                <option key={note.noteHash} value={note.noteHash}>
                  {note.title}
                </option>
              ))}
            </select>
          </div>
          <Button variant="secondary" onClick={() => void onExport()}>
            {t("export.button")}
          </Button>
        </div>
      ) : (
        <p>{t("export.empty")}</p>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" pending={busy} onClick={() => fileInput.current?.click()}>
          {t("import.button")}
        </Button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => void onFile(e)} />
      </div>
      <p role="status" aria-live="polite" className={styles.status}>
        {status}
      </p>
    </>
  );
}
