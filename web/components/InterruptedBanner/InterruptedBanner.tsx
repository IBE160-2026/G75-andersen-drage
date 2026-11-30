"use client";

import { format, t } from "../../i18n/messages";
import { Button } from "../Button/Button";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import styles from "./InterruptedBanner.module.css";

const ERROR_ID = "banner-error";

/**
 * Interrupted Round banner (FR-15, UX-DR20, Story 3.5; DESIGN.md › Banner): a `region` named
 * `banner.label` with `banner.interrupted` ("{n} av {m} besvart"), then 'Fortsett' (primary) and
 * 'Ny runde' (`result.next`, secondary): its only Tab stops. It takes the start block's slot on
 * Notatoversikt, so 'Start runde' is not rendered while it shows. 'Ny runde' runs the shared start path:
 * pending while it runs (both buttons, so 'Fortsett' cannot open the Round being abandoned),
 * `err.generation` inline (described by) on a failure.
 */
export function InterruptedBanner({
  answered,
  total,
  onContinue,
  onNewRound,
  pending,
  failed,
}: {
  /** Answers stored in the Round (n). */
  answered: number;
  /** Items in the Round (m). */
  total: number;
  onContinue: () => void;
  onNewRound: () => void;
  pending: boolean;
  failed: boolean;
}) {
  return (
    <div role="region" aria-label={t("banner.label")} className={styles.banner}>
      <p className={styles.text}>{format("banner.interrupted", { n: String(answered), m: String(total) })}</p>
      <div className={styles.actions}>
        <Button variant="primary" pending={pending} onClick={onContinue}>
          {t("banner.continue")}
        </Button>
        <Button
          variant="secondary"
          pending={pending}
          aria-describedby={failed ? ERROR_ID : undefined}
          onClick={onNewRound}
        >
          {t("result.next")}
        </Button>
      </div>
      {failed ? (
        <div className={styles.error}>
          <ErrorMessage id={ERROR_ID} text={t("err.generation")} />
        </div>
      ) : null}
    </div>
  );
}
