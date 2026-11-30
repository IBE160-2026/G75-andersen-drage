// Story 3.6: the Item part of a Simpler request and the browser's accept rule (Quote Check, Passage mismatch).
import { describe, expect, it } from "vitest";
import { acceptSimpler, simplerRequestItem } from "./simpler";
import type { Passage, VerifiedFlashcard, VerifiedQuizQuestion } from "./types";

const P1: Passage = { id: "p1", text: "Fotosyntese er prosessen der planter lager sukker av lys og vann." };
const P2: Passage = { id: "p2", text: "Klorofyll er det grønne stoffet som fanger lysenergi i bladene." };
const BY_ID = new Map([P1, P2].map((p) => [p.id, p] as const));
const QUOTE = "prosessen der planter lager sukker";
const NBSP = String.fromCharCode(0xa0);

const CARD: VerifiedFlashcard = { id: "k-a.fc1", front: "Hva er fotosyntese?", back: "Planter lager sukker.", passageId: "p1", quote: QUOTE };
const QUESTION: VerifiedQuizQuestion = {
  id: "k-a.qq1",
  question: "Hva lager planter?",
  options: ["Salt", "Sukker", "Olje", "Stein"],
  correctIndex: 1,
  passageId: "p1",
  quote: QUOTE,
};

describe("simplerRequestItem", () => {
  it("Flashcard: front and back", () => {
    expect(simplerRequestItem(CARD)).toEqual({ question: "Hva er fotosyntese?", answer: "Planter lager sukker.", quote: QUOTE });
  });

  it("Quiz Question: the stem and the correct option", () => {
    expect(simplerRequestItem(QUESTION)).toEqual({ question: "Hva lager planter?", answer: "Sukker", quote: QUOTE });
  });
});

describe("acceptSimpler", () => {
  const result = { text: "  Planter lager mat av lys.  ", passageId: "p1", quote: QUOTE };

  it("accepts a Quote in the Item's Passage; text trimmed", () => {
    expect(acceptSimpler(result, CARD, BY_ID)).toEqual({ text: "Planter lager mat av lys.", passageId: "p1", quote: QUOTE });
  });

  it("normalizes the Quote before the check", () => {
    const accepted = acceptSimpler({ ...result, quote: `prosessen  der planter${NBSP}lager sukker` }, CARD, BY_ID);
    expect(accepted?.quote).toBe(QUOTE);
  });

  it("rejects another Passage, even with a valid Quote there", () => {
    expect(acceptSimpler({ ...result, passageId: "p2", quote: "det grønne stoffet som fanger lysenergi" }, CARD, BY_ID)).toBeNull();
  });

  it("rejects a Quote that is not in the Passage, too short or too long", () => {
    expect(acceptSimpler({ ...result, quote: "planter lager salt av sand og stein" }, CARD, BY_ID)).toBeNull();
    expect(acceptSimpler({ ...result, quote: "planter" }, CARD, BY_ID)).toBeNull();
    expect(acceptSimpler({ ...result, quote: P1.text.repeat(6) }, CARD, BY_ID)).toBeNull();
  });

  it("rejects a blank text and an unknown Passage", () => {
    expect(acceptSimpler({ ...result, text: "   " }, CARD, BY_ID)).toBeNull();
    expect(acceptSimpler({ ...result, passageId: "p9" }, { passageId: "p9" }, BY_ID)).toBeNull();
  });
});
