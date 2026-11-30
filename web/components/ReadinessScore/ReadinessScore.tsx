import type { Readiness } from "../../core/readiness";
import { format, t } from "../../i18n/messages";
import styles from "./ReadinessScore.module.css";

export type ReadinessVariant = "bar" | "headline" | "inline";

/** The gap note's text, or null when every Key Concept is covered. */
export function gapNote(notCovered: number): string | null {
  if (notCovered <= 0) return null;
  return notCovered === 1 ? t("readiness.gapOne") : format("readiness.gap", { k: String(notCovered) });
}

/**
 * Readiness Score with its gap note (FR-19, UX-DR5, UX-DR6, Story 3.2). `readiness` is "Klar for eksamen
 * [{n} %]": the bracketed value renders in `<strong>` (`accent-strong`), and the score stays on one line.
 * The gap note follows the score in the same element whenever ≥ 1 concept is not covered. With zero
 * eligible concepts (`percent === null`) nothing renders: no score and no gap note. Plain text, no Tab stop.
 * `bar`: top bar and Status strip; `headline`: Notatoversikt (`headline` size, gap note under it);
 * `inline`: a Note row's meta line, joined with " · ".
 */
export function ReadinessScore({ value, variant }: { value: Readiness; variant: ReadinessVariant }) {
  if (value.percent === null) return null;
  const text = format("readiness", { n: String(value.percent) });
  const match = text.match(/^([\s\S]*)\[([^\]]+)\]([\s\S]*)$/);
  const [before, strong, after] = match ? [match[1], match[2], match[3]] : [text, null, ""];
  const gap = gapNote(value.notCovered);
  const Tag = variant === "headline" ? "p" : "span";
  return (
    <Tag className={`${styles.readiness} ${styles[variant]}`}>
      <span className={styles.score}>
        {before}
        {strong ? <strong className={styles.value}>{strong}</strong> : null}
        {after}
      </span>
      {gap ? (
        <>
          {variant === "inline" ? " · " : " "}
          <span className={styles.gap}>{gap}</span>
        </>
      ) : null}
    </Tag>
  );
}
