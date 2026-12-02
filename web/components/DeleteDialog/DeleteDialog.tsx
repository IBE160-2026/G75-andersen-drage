"use client";

import { Dialog } from "radix-ui";
import { useId, useRef, useState } from "react";
import { format, t } from "../../i18n/messages";
import { Button, buttonClass } from "../Button/Button";
import consentStyles from "../ConsentDialog/ConsentDialog.module.css";
import styles from "./DeleteDialog.module.css";

/**
 * Permanent delete confirm (Story 4.3; EXPERIENCE.md › Component Patterns › Dialog, Checkbox; DESIGN.md ›
 * Dialog, Checkbox). A Radix Dialog styled like the Consent dialog: `delete.confirm` as its `h2` title, a
 * native 'Ikke spør igjen' checkbox with a visible label, then 'Avbryt' and 'Slett'. Focus is trapped and
 * starts on 'Avbryt'; Esc, an outside click and 'Avbryt' cancel. `onConfirm(dontAsk)` reports the checkbox.
 * The page owns focus after closing: `onClosed` runs in Radix's `onCloseAutoFocus` (trigger, or the row rule).
 * `title` is null while closed; the checkbox starts unchecked on every open.
 */
export function DeleteDialog({
  title,
  onCancel,
  onConfirm,
  onClosed,
}: {
  title: string | null;
  onCancel: () => void;
  onConfirm: (dontAsk: boolean) => void;
  onClosed: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const [dontAsk, setDontAsk] = useState(false);
  const checkboxId = useId();

  return (
    <Dialog.Root
      open={title !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={consentStyles.overlay} />
        <Dialog.Content
          className={consentStyles.content}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            setDontAsk(false);
            cancel.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClosed();
          }}
        >
          <Dialog.Title className={consentStyles.title}>
            {title === null ? null : format("delete.confirm", { tittel: title })}
          </Dialog.Title>
          <div className={styles.check}>
            <input
              id={checkboxId}
              type="checkbox"
              className={styles.checkbox}
              checked={dontAsk}
              onChange={(event) => setDontAsk(event.currentTarget.checked)}
            />
            <label htmlFor={checkboxId} className={styles.label}>
              {t("delete.dontAsk")}
            </label>
          </div>
          <div className={consentStyles.actions}>
            <button ref={cancel} type="button" className={buttonClass("secondary")} data-variant="secondary" onClick={onCancel}>
              {t("delete.cancel")}
            </button>
            <Button variant="primary" onClick={() => onConfirm(dontAsk)}>
              {t("delete.submit")}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
