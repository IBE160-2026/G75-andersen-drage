"use client";

import { notFound } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAppSettings } from "../../components/AppSettings/AppSettings";
import { DeleteDialog } from "../../components/DeleteDialog/DeleteDialog";
import { NoteRow } from "../../components/NoteRow/NoteRow";
import { Screen, ScreenHeading } from "../../components/Screen/Screen";
import { MAIN_ID } from "../../components/AppShell/ids";
import { focusTargetAfterRemoval, notesForMode, sortNotes } from "../../core/notesList";
import { readiness } from "../../core/readiness";
import { features } from "../../features";
import { format, t } from "../../i18n/messages";
import { deleteNote, listNotes, setArchived, type NoteListEntry } from "../../storage/db";
import startStyles from "../page.module.css";
import styles from "./page.module.css";

/** Where focus goes after the next render: a row's 'Gjenopprett', the h1, or a trigger to return to. */
type FocusAfter = { hash: string } | { heading: true } | { element: HTMLElement } | null;

/**
 * Arkiv (Story 4.3; EXPERIENCE.md › Screen inventory 8, Flow 4, Note Lifecycle). Behind features.archive: with
 * the flag off the route is `notFound()`. The archived Notes of the current mode (Demo Mode on → only `demo:`
 * Notes), sorted like 'Dine notater', as Arkiv rows: plain title, 'Gjenopprett' and 'Slett for godt'. No row
 * opens a Note and nothing here calls the Proxy. Empty: `archive.empty` under the h1 "Arkiv".
 * 'Gjenopprett' un-archives the Note. 'Slett for godt' deletes every record of the Note (`deleteNote`), after
 * the delete dialog unless the warning is off (Innstillinger › Sletting, or 'Ikke spør igjen' checked with
 * 'Slett', which stores the setting off). After a restore or delete the row goes, `restore.done` /
 * `delete.done` is announced in the polite status region, and focus moves to the next row's 'Gjenopprett',
 * else the previous one's, else the h1. Esc or 'Avbryt' in the dialog returns focus to the row's trigger; a
 * failed write (also D-35, a newer record) keeps the row and returns focus to the trigger.
 */
export default function ArchivePage() {
  if (!features.archive) notFound();
  return <Archive />;
}

function Archive() {
  const { settings, setDeleteWarning } = useAppSettings();
  // null until the list read settles.
  const [stored, setStored] = useState<NoteListEntry[] | null>(null);
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState<{ entry: NoteListEntry; trigger: HTMLElement } | null>(null);
  const focusAfter = useRef<FocusAfter>(null);
  const pending = useRef(false);

  useEffect(() => {
    let current = true;
    void listNotes().then((result) => {
      if (current) setStored(result.ok ? result.value.archived : []);
    });
    return () => {
      current = false;
    };
  }, []);

  // After a removal (or a closed dialog), once the rows have rendered.
  useEffect(() => {
    const target = focusAfter.current;
    if (target === null || confirm !== null) return;
    focusAfter.current = null;
    focus(target);
  });

  if (stored === null) return null;

  const notes = sortNotes(notesForMode(stored.map((e) => e.note), settings.demoMode === true));
  const entries = new Map(stored.map((e) => [e.note.noteHash, e]));
  const shown = notes.map((note) => note.noteHash);
  const now = new Date();

  function removed(hash: string, message: string) {
    const next = focusTargetAfterRemoval(shown, hash);
    focusAfter.current = next === null ? { heading: true } : { hash: next };
    setStored((prev) => prev?.filter((e) => e.note.noteHash !== hash) ?? prev);
    setStatus(message);
  }

  async function restore(entry: NoteListEntry) {
    if (pending.current) return;
    pending.current = true;
    const result = await setArchived(entry.note.noteHash, false);
    pending.current = false;
    if (result.ok) removed(entry.note.noteHash, format("restore.done", { tittel: entry.note.title }));
  }

  /** `dontAsk`: 'Ikke spør igjen' was checked; the warning is stored off only once the delete succeeded. */
  async function remove(entry: NoteListEntry, trigger: HTMLElement, dontAsk = false) {
    if (pending.current) return;
    pending.current = true;
    const result = await deleteNote(entry.note.noteHash);
    pending.current = false;
    const dialogOpen = confirm !== null;
    if (result.ok) {
      if (dontAsk) setDeleteWarning(false);
      removed(entry.note.noteHash, format("delete.done", { tittel: entry.note.title }));
    } else if (dialogOpen) {
      // The dialog's close hands focus back to the trigger.
      focusAfter.current = { element: trigger };
    } else {
      // No dialog and no render to come: focus the trigger now rather than queueing it.
      focus({ element: trigger });
    }
    setConfirm(null);
  }

  function askDelete(entry: NoteListEntry, trigger: HTMLElement) {
    if (settings.deleteWarning === false) void remove(entry, trigger);
    else setConfirm({ entry, trigger });
  }

  return (
    <Screen title="title.archive">
      <ScreenHeading>{t("title.archive")}</ScreenHeading>
      {notes.length === 0 ? (
        <p className={styles.empty}>{t("archive.empty")}</p>
      ) : (
        <ul className={startStyles.rows}>
          {notes.map((note) => {
            const entry = entries.get(note.noteHash)!;
            const score = entry.concepts ? readiness(entry.concepts, entry.progress) : null;
            return (
              <NoteRow
                key={note.noteHash}
                variant="archive"
                note={note}
                now={now}
                readiness={score}
                onRestore={() => void restore(entry)}
                onDelete={(trigger) => askDelete(entry, trigger)}
              />
            );
          })}
        </ul>
      )}
      <div role="status" className="visually-hidden">
        {status}
      </div>
      <DeleteDialog
        title={confirm?.entry.note.title ?? null}
        onCancel={() => {
          if (confirm) focusAfter.current = { element: confirm.trigger };
          setConfirm(null);
        }}
        onConfirm={(dontAsk) => {
          if (!confirm) return;
          void remove(confirm.entry, confirm.trigger, dontAsk);
        }}
        onClosed={() => {
          const target = focusAfter.current;
          if (target === null) return;
          focusAfter.current = null;
          focus(target);
        }}
      />
    </Screen>
  );
}

function focus(target: NonNullable<FocusAfter>) {
  if ("element" in target) {
    if (target.element.isConnected) {
      target.element.focus();
      return;
    }
  } else if ("hash" in target) {
    const button = document.querySelector<HTMLElement>(`[data-row-restore="${target.hash}"]`);
    if (button) {
      button.focus();
      return;
    }
  }
  document.querySelector<HTMLElement>(`#${MAIN_ID} h1`)?.focus();
}
