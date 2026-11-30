"use client";

import { t } from "../../i18n/messages";
import { Button } from "../Button/Button";
import styles from "./PasteField.module.css";

/**
 * Paste text area (Story 3.4, FR-2; DESIGN.md › Text area, mockup key-start `.field`): a visibly labelled
 * `<textarea>` and the primary `start.paste.submit` button under it. The text is owned by the caller, so
 * it survives a rejection and a trip through Genererer. While `busy` the text area is aria-disabled and
 * read-only, the button aria-disabled, and a submit is ignored. `errorId` ties an inline field error to
 * the text area, as on the drop zone.
 */
export function PasteField({
  id,
  value,
  busy,
  errorId,
  onChange,
  onSubmit,
}: {
  id: string;
  value: string;
  busy: boolean;
  errorId?: string;
  onChange: (value: string) => void;
  onSubmit: (text: string) => void;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {t("start.paste.label")}
      </label>
      <textarea
        id={id}
        rows={3}
        className={styles.area}
        value={value}
        readOnly={busy}
        aria-disabled={busy || undefined}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      <div className={styles.actions}>
        <Button
          variant="primary"
          pending={busy}
          onClick={() => {
            if (!busy) onSubmit(value);
          }}
        >
          {t("start.paste.submit")}
        </Button>
      </div>
    </div>
  );
}
