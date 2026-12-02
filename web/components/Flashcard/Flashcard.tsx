"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { VerifiedFlashcard } from "../../core/types";
import { format, t } from "../../i18n/messages";
import { Button } from "../Button/Button";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { Kbd } from "../Kbd/Kbd";
import { SourceRef, type ReturnContext } from "../ReferenceJump/ReferenceJump";
import { QuoteBlock } from "../QuoteBlock/QuoteBlock";
import { SHORTCUT_KEYS } from "../../core/shortcuts";
import { SHORTCUT_REGION_ATTR } from "../Round/useShortcuts";
import styles from "./Flashcard.module.css";

const MARK_ERROR_ID = "mark-error";

/** Story 3.6: 'Forklar enklere' for the actions row and its output below, both owned by the Round screen. */
export type SimplerSlot = { button: ReactNode; result: ReactNode };

/**
 * Flashcard region (UX-DR13, Story 2.2). A `section` labelled by the Item `h2` ("Kort {x} av {y}", which
 * the Round screen renders in its progress line), with the concept chip on top. Front: the question in
 * `card-front` serif and "Kilde: Pn" (the reference jump works before reveal), no Quote. 'Snu kortet'
 * reveals the back: the answer in `card-back` (focused), a dashed divider and the Quote block with the
 * reference; then 'Kunne det ikke' / 'Kunne det'. `revealed` is held by the Round screen, so it survives
 * the mobile 'Kilde' tab unmounting the card during a reference jump; focus moves to the answer only on
 * the reveal itself, never when a revealed card mounts again (the return focuses the reference). While
 * a mark saves (`pending`) both marks are `aria-disabled`; `failed` shows `err.generation` inline, named
 * by both marks. Story 3.6: on the back, `simpler.button` goes in the actions row after the marks and
 * `simpler.result` below it.
 *
 * Story 4.1: with `shortcuts` (the Round screen's keydown handler is active) 'Snu kortet' and the marks show
 * an `aria-hidden` Keyboard hint and carry `aria-keyshortcuts` (Space, 1, 2), and the section is a
 * `tabIndex={-1}` shortcut region, so a click on the card text keeps focus in scope. The answer is focused
 * whenever `revealed` turns true while the card is mounted (button or Space), never when it mounts revealed.
 */
export function Flashcard({
  card,
  conceptName,
  position,
  headingId,
  lang,
  revealed,
  onReveal,
  pending,
  failed,
  onMark,
  simpler,
  shortcuts = false,
}: {
  card: VerifiedFlashcard;
  conceptName: string;
  /** 1-based "x" of "Kort x av y", for the return context "Viser Pn fra kort x". */
  position: number;
  headingId: string;
  lang: string;
  revealed: boolean;
  onReveal: () => void;
  pending: boolean;
  failed: boolean;
  onMark: (knew: boolean) => void;
  simpler?: SimplerSlot;
  /** Story 4.1: shortcuts are active (flag on, 'Hurtigtaster' not off): hints, aria-keyshortcuts, region. */
  shortcuts?: boolean;
}) {
  const answerRef = useRef<HTMLParagraphElement>(null);
  // The last `revealed` this mounted card saw; a revealed card mounting again starts true, so no focus.
  const wasRevealed = useRef(revealed);

  useEffect(() => {
    if (revealed && !wasRevealed.current) answerRef.current?.focus();
    wasRevealed.current = revealed;
  }, [revealed]);

  const returnContext: ReturnContext = { from: format("return.from.card", { x: String(position) }), action: t("return.card") };
  const ref = <SourceRef id={`ref-${card.id}`} passageId={card.passageId} quote={card.quote} returnContext={returnContext} />;
  const describedBy = failed ? MARK_ERROR_ID : undefined;

  return (
    <section
      aria-labelledby={headingId}
      className={styles.card}
      tabIndex={shortcuts ? -1 : undefined}
      {...(shortcuts ? { [SHORTCUT_REGION_ATTR]: "" } : {})}
    >
      <div className={styles.top}>
        <span lang={lang} className={styles.conceptChip}>
          {conceptName}
        </span>
      </div>
      <p lang={lang} className={styles.front}>
        {card.front}
      </p>
      {revealed ? (
        <>
          <p ref={answerRef} tabIndex={-1} lang={lang} className={styles.back}>
            {card.back}
          </p>
          <hr className={styles.divider} />
          <QuoteBlock quote={card.quote} lang={lang}>
            {ref}
          </QuoteBlock>
          <div className={styles.actions}>
            <Button
              variant="secondary"
              pending={pending}
              aria-describedby={describedBy}
              aria-keyshortcuts={shortcuts ? SHORTCUT_KEYS.unknown : undefined}
              onClick={() => onMark(false)}
            >
              {t("card.unknown")}
              {shortcuts ? <Kbd>{SHORTCUT_KEYS.unknown}</Kbd> : null}
            </Button>
            <Button
              variant="primary"
              pending={pending}
              aria-describedby={describedBy}
              aria-keyshortcuts={shortcuts ? SHORTCUT_KEYS.known : undefined}
              onClick={() => onMark(true)}
            >
              {t("card.known")}
              {shortcuts ? <Kbd>{SHORTCUT_KEYS.known}</Kbd> : null}
            </Button>
            {simpler?.button}
          </div>
          {failed ? <ErrorMessage id={MARK_ERROR_ID} text={t("err.generation")} /> : null}
          {simpler?.result}
        </>
      ) : (
        <>
          <p className={styles.ref}>{ref}</p>
          <div className={styles.actions}>
            <Button variant="primary" aria-keyshortcuts={shortcuts ? SHORTCUT_KEYS.reveal : undefined} onClick={onReveal}>
              {t("card.reveal")}
              {shortcuts ? <Kbd>{t("kbd.space")}</Kbd> : null}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
