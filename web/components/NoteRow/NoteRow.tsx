import Link from "next/link";
import { lastPractisedLabel } from "../../core/notesList";
import type { Readiness } from "../../core/readiness";
import { notePath } from "../../core/routes";
import type { Note } from "../../core/types";
import { format } from "../../i18n/messages";
import { ReadinessScore } from "../ReadinessScore/ReadinessScore";
import styles from "./NoteRow.module.css";

/**
 * Note row (DESIGN.md › Note row, EXPERIENCE.md › Component Patterns › Note row; mockup key-start, frame b).
 * The title is a real link to the Note's Notatoversikt, stretched over the whole row (`::after`), cut to one
 * line with an ellipsis and keeping the full title as its text and `title`. The meta line is
 * `row.lastPractised` (Story 3.1) · Readiness Score · gap note (Story 3.2; the gap note only when > 0),
 * joined with " · ". Without a score (no readable Study Set, `readiness` null, or zero eligible concepts)
 * it is the label alone. The row controls come later (Epic 4) as siblings of the link, never inside it.
 * `now` is passed in so a list renders every row against the same moment.
 */
export function NoteRow({
  note,
  now,
  readiness = null,
}: {
  note: Pick<Note, "noteHash" | "title" | "lastPractisedAt">;
  now: Date;
  readiness?: Readiness | null;
}) {
  const label = lastPractisedLabel(note.lastPractisedAt, now);
  return (
    <li className={styles.row}>
      <Link href={notePath(note.noteHash)} className={styles.title} title={note.title}>
        {note.title}
      </Link>
      <p className={styles.meta}>
        {format(label.key, label.vars)}
        {readiness && readiness.percent !== null ? (
          <>
            {" · "}
            <ReadinessScore value={readiness} variant="inline" />
          </>
        ) : null}
      </p>
    </li>
  );
}
