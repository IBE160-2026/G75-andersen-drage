"use client";

import Link from "next/link";
import { useId } from "react";
import { DEFAULT_IMPORTANCE_LEVEL } from "../../core/noteRecord";
import { IMPORTANCE_LEVELS, lastPractisedLabel, type ImportanceLevel } from "../../core/notesList";
import type { Readiness } from "../../core/readiness";
import { notePath } from "../../core/routes";
import type { Note } from "../../core/types";
import { format, t } from "../../i18n/messages";
import { Button } from "../Button/Button";
import { ReadinessScore } from "../ReadinessScore/ReadinessScore";
import styles from "./NoteRow.module.css";

type RowNote = Pick<Note, "noteHash" | "title" | "lastPractisedAt"> & Partial<Pick<Note, "importanceLevel">>;

type Props = {
  note: RowNote;
  now: Date;
  readiness?: Readiness | null;
} & (
  | {
      variant?: "start";
      /** Story 4.2: the importance select before 'Arkiver'; left out (no select) while features.importance is off. */
      onImportanceChange?: (level: ImportanceLevel) => void;
      /** Story 4.3: 'Arkiver' after the link; left out (no button) while features.archive is off. */
      onArchive?: (trigger: HTMLButtonElement) => void;
    }
  | {
      /** Story 4.3: an Arkiv row (title as plain text, 'Gjenopprett' + 'Slett for godt'). */
      variant: "archive";
      onRestore: () => void;
      onDelete: (trigger: HTMLButtonElement) => void;
    }
);

/** DESIGN.md › Note row: the 'Arkiver' archive-box glyph. Decorative: the button's name carries it. */
function ArchiveIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
    </svg>
  );
}

const isLevel = (value: number): value is ImportanceLevel => (IMPORTANCE_LEVELS as readonly number[]).includes(value);

/** Story 4.2: the row's importance select (a sibling of the title link, never inside it). */
function ImportanceSelect({ note, onChange }: { note: RowNote; onChange: (level: ImportanceLevel) => void }) {
  const level = note.importanceLevel ?? DEFAULT_IMPORTANCE_LEVEL;
  return (
    <select
      className={styles.importance}
      value={level}
      aria-label={format("importance.name", { tittel: note.title, n: String(level) })}
      data-row-importance={note.noteHash}
      onChange={(event) => {
        const next = Number(event.currentTarget.value);
        if (isLevel(next) && next !== level) onChange(next);
      }}
    >
      {IMPORTANCE_LEVELS.map((value) => (
        <option key={value} value={value}>
          {t(`importance.option.${value}`)}
        </option>
      ))}
    </select>
  );
}

/**
 * Note row (DESIGN.md › Note row, EXPERIENCE.md › Component Patterns › Note row; mockup key-start, frame b).
 * The title is a real link to the Note's Notatoversikt, stretched over the whole row (`::after`), cut to one
 * line with an ellipsis and keeping the full title as its text and `title`. The meta line is
 * `row.lastPractised` (Story 3.1) · Readiness Score · gap note (Story 3.2; the gap note only when > 0),
 * joined with " · ". Without a score (no readable Study Set, `readiness` null, or zero eligible concepts)
 * it is the label alone. `now` is passed in so a list renders every row against the same moment.
 * Story 4.3: with `onArchive`, the 'Arkiver' ghost icon button (name `archive.button`) follows the link as a
 * sibling and its own Tab stop, above the link's overlay. The `archive` variant (Arkiv) has no link: the title
 * is plain text, and the row holds 'Gjenopprett' (secondary) and 'Slett for godt' (ghost), each described by
 * the title. `data-row-*` attributes let the page find a row's first control to focus after a removal.
 * Story 4.2: with `onImportanceChange`, the native importance select (DESIGN.md › Importance select; name
 * `importance.name`, options `importance.option.*`) comes first in the controls, before 'Arkiver'. It shows
 * the stored level and is controlled: a change only calls `onImportanceChange`, and the select shows the new
 * level once the page re-renders with it. `data-row-importance` lets the page refocus it after a re-sort.
 */
export function NoteRow(props: Props) {
  const { note, now, readiness = null } = props;
  const titleId = useId();
  const label = lastPractisedLabel(note.lastPractisedAt, now);
  const archiveRow = props.variant === "archive";

  return (
    <li className={styles.row} data-variant={archiveRow ? "archive" : "start"}>
      <div className={styles.text}>
        {archiveRow ? (
          <p id={titleId} className={styles.title} title={note.title}>
            {note.title}
          </p>
        ) : (
          <Link
            href={notePath(note.noteHash)}
            className={`${styles.title} ${styles.link}`}
            title={note.title}
            data-row-link={note.noteHash}
          >
            {note.title}
          </Link>
        )}
        <p className={styles.meta}>
          {format(label.key, label.vars)}
          {readiness && readiness.percent !== null ? (
            <>
              {" · "}
              <ReadinessScore value={readiness} variant="inline" />
            </>
          ) : null}
        </p>
      </div>
      {props.variant === "archive" ? (
        <div className={styles.controls}>
          <Button variant="secondary" aria-describedby={titleId} data-row-restore={note.noteHash} onClick={props.onRestore}>
            {t("archive.restore")}
          </Button>
          <Button variant="ghost" aria-describedby={titleId} onClick={(event) => props.onDelete(event.currentTarget)}>
            {t("archive.delete")}
          </Button>
        </div>
      ) : props.onArchive || props.onImportanceChange ? (
        <div className={styles.controls}>
          {props.onImportanceChange ? (
            <ImportanceSelect note={note} onChange={props.onImportanceChange} />
          ) : null}
          {props.onArchive ? (
            <Button
              variant="ghost"
              className={styles.archive}
              aria-label={format("archive.button", { tittel: note.title })}
              onClick={(event) => props.onArchive?.(event.currentTarget)}
            >
              <ArchiveIcon />
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
