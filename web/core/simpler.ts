// Explain Simpler (Story 3.6, FR-16, AD-3): the Item part of the request and the browser's accept rule.
// Pure. A Simpler Explanation is shown only when it cites the Item's own Passage and its Quote passes
// the Quote Check against the stored Passage; it is never stored.
import type { Passage, VerifiedFlashcard, VerifiedQuizQuestion } from "./types";
import { quoteCheck } from "./verifyStudySet";

/** The Item as the Proxy reads it: Flashcard front/back, or Quiz stem and its correct option. */
export type SimplerRequestItem = { question: string; answer: string; quote: string };

/** Structural subset of the contract's SimplerExplanation, so core/ does not import api/. */
export type RawSimplerExplanation = { text: string; passageId: string; quote: string };

/** An accepted Simpler Explanation; `quote` is the normalized Quote, an exact substring of the Passage. */
export type AcceptedSimpler = { text: string; passageId: string; quote: string };

export function simplerRequestItem(item: VerifiedFlashcard | VerifiedQuizQuestion): SimplerRequestItem {
  if ("front" in item) return { question: item.front, answer: item.back, quote: item.quote };
  return { question: item.question, answer: item.options[item.correctIndex] ?? "", quote: item.quote };
}

/**
 * The accept rule: same Passage ID as the Item, a non-blank text, and a Quote that passes the Quote Check
 * against that stored Passage. Returns the explanation to show, or null (`simpler.fail`).
 */
export function acceptSimpler(
  result: RawSimplerExplanation,
  item: { passageId: string },
  passagesById: ReadonlyMap<string, Passage>,
): AcceptedSimpler | null {
  if (result.passageId !== item.passageId) return null;
  const text = result.text.trim();
  if (text === "") return null;
  const quote = quoteCheck(item.passageId, result.quote, passagesById);
  return quote === null ? null : { text, passageId: item.passageId, quote };
}
