"use client";

import Link from "next/link";
import { t } from "../../i18n/messages";
import styles from "./Toast.module.css";

export type ToastProps = {
  /** The status text; null renders the empty region (kept mounted so the next message is announced). */
  message: string | null;
  /** 'Angre' (archive.undo): a text button after the message. */
  onUndo?: () => void;
  /** 'Vis arkiv' (archive.show): a link after 'Angre'. */
  showHref?: string;
};

/**
 * Toast (archive undo; DESIGN.md › Toast, EXPERIENCE.md › Component Patterns › Toast; Story 4.3). A
 * `role="status"` region fixed at the bottom centre of the viewport. It has no timer: the next message
 * replaces it. One line (wrapping when narrow): the message, then 'Angre' and 'Vis arkiv' when given,
 * separated by an `ink-muted` "·". No shadow in Lesesal; Kveldsmodus adds the card shadow (`--elevation-card`).
 */
export function Toast({ message, onUndo, showHref }: ToastProps) {
  return (
    <div role="status" className={styles.region} data-toast="">
      {message ? (
        <div className={styles.toast}>
          <span>{message}</span>
          {onUndo ? (
            <button type="button" className={styles.action} onClick={onUndo}>
              {t("archive.undo")}
            </button>
          ) : null}
          {onUndo && showHref ? (
            <span className={styles.separator} aria-hidden="true">
              ·
            </span>
          ) : null}
          {showHref ? (
            <Link href={showHref} className={styles.action}>
              {t("archive.show")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
