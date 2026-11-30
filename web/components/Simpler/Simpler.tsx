"use client";

import type { AcceptedSimpler } from "../../core/simpler";
import { t } from "../../i18n/messages";
import { Button } from "../Button/Button";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { QuoteBlock } from "../QuoteBlock/QuoteBlock";
import { SourceRef, type ReturnContext } from "../ReferenceJump/ReferenceJump";
import styles from "./Simpler.module.css";

/** One Item's Explain Simpler state, held by the Round screen (never stored). */
export type SimplerView = { phase: "pending" } | { phase: "done"; explanation: AcceptedSimpler } | { phase: "failed" };

/**
 * 'Forklar enklere' (DESIGN.md › Explain Simpler): a ghost button in the Item's actions row. While the
 * request is pending it is `aria-disabled` (a press sends nothing) and keeps focus.
 */
export function SimplerButton({ view, onPress }: { view: SimplerView | null; onPress: () => void }) {
  return (
    <Button variant="ghost" pending={view?.phase === "pending"} onClick={onPress}>
      {t("simpler.button")}
    </Button>
  );
}

/**
 * The Explain Simpler output under the actions row (UX-DR12, FR-16). A persistent polite live line holds
 * `simpler.pending` while pending, then the explanation text (`card-back`, `lang` = the Note's language),
 * which is followed by its Quote block and "Kilde: Pn". A failure is `simpler.fail` with the Item's own
 * Quote block. Nothing shows before the first press.
 */
export function SimplerResult({
  view,
  itemId,
  passageId,
  itemQuote,
  lang,
  returnContext,
}: {
  view: SimplerView | null;
  itemId: string;
  passageId: string;
  itemQuote: string;
  lang: string;
  returnContext: ReturnContext;
}) {
  const refId = `ref-${itemId}-simpler`;
  return (
    <div className={styles.simpler}>
      <div role="status" className={styles.live}>
        {view?.phase === "pending" ? <p className={styles.pending}>{t("simpler.pending")}</p> : null}
        {view?.phase === "done" ? (
          <p lang={lang} className={styles.text}>
            {view.explanation.text}
          </p>
        ) : null}
      </div>
      {view?.phase === "done" ? (
        <QuoteBlock quote={view.explanation.quote} lang={lang}>
          <SourceRef id={refId} passageId={view.explanation.passageId} quote={view.explanation.quote} returnContext={returnContext} />
        </QuoteBlock>
      ) : null}
      {view?.phase === "failed" ? (
        <>
          <ErrorMessage text={t("simpler.fail")} />
          <QuoteBlock quote={itemQuote} lang={lang}>
            <SourceRef id={refId} passageId={passageId} quote={itemQuote} returnContext={returnContext} />
          </QuoteBlock>
        </>
      ) : null}
    </div>
  );
}
