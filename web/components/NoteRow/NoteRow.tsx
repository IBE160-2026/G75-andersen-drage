import Link from "next/link";
import { lastPractisedLabel } from "../../core/notesList";
import { notePath } from "../../core/routes";
import type { Note } from "../../core/types";
import { format } from "../../i18n/messages";
import styles from "./NoteRow.module.css";

/**
 * Note row (DESIGN.md › Note row, EXPERIENCE.md › Component Patterns › Note row; mockup key-start, frame b).
 * The title is a real link to the Note's Notatoversikt, stretched over the whole row (`::after`), cut to one
 * line with an ellipsis and keeping the full title as its text and `title`. The meta line is
 * `row.lastPractised` (Story 3.1); Readiness and the row controls come later (Story 3.2, Epic 4) as siblings
 * of the link, never inside it. `now` is passed in so a list renders every row against the same moment.
 */
export function NoteRow({ note, now }: { note: Pick<Note, "noteHash" | "title" | "lastPractisedAt">; now: Date }) {
  const label = lastPractisedLabel(note.lastPractisedAt, now);
  return (
    <li className={styles.row}>
      <Link href={notePath(note.noteHash)} className={styles.title} title={note.title}>
        {note.title}
      </Link>
      <p className={styles.meta}>{format(label.key, label.vars)}</p>
    </li>
  );
}
