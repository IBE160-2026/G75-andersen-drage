// Readiness Score (FR-19, AD-3, AD-21, Story 3.2). Pure, computed on every render and never stored.
import type { ConceptProgress } from "./round";
import type { VerifiedKeyConcept } from "./types";

export type Readiness = {
  /** Known ÷ eligible as a whole percent (halves round up); null with zero eligible concepts. */
  percent: number | null;
  /** Key Concepts with no verified Item (*not covered*): the gap note's count. */
  notCovered: number;
};

/**
 * Eligible = covered concepts. Known = eligible concepts whose progress row has `state: "known"`.
 * Rows for unknown or not-covered concept IDs are ignored (a pruned concept's stale row never counts).
 * Integer rounding, halves up: `floor((200 × known + eligible) / (2 × eligible))` (5/8 → 63, 1/8 → 13).
 */
export function readiness(
  concepts: readonly Pick<VerifiedKeyConcept, "id" | "covered">[],
  progress: readonly Pick<ConceptProgress, "keyConceptId" | "state">[],
): Readiness {
  const known = new Set(progress.filter((p) => p.state === "known").map((p) => p.keyConceptId));
  let eligible = 0;
  let knownCount = 0;
  let notCovered = 0;
  for (const concept of concepts) {
    if (!concept.covered) {
      notCovered += 1;
      continue;
    }
    eligible += 1;
    if (known.has(concept.id)) knownCount += 1;
  }
  const percent = eligible === 0 ? null : Math.floor((200 * knownCount + eligible) / (2 * eligible));
  return { percent, notCovered };
}
