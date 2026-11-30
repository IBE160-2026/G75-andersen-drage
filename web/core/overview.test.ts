// Story 1.11: pure Notatoversikt helpers (concept sort, fileName rebuild, lang mapping).
import { describe, expect, it } from "vitest";
import {
  contentLang,
  extractedFromNote,
  hasCoveredConcept,
  noteFileName,
  passageLabel,
  sortConcepts,
  splitQuote,
} from "./overview";
import type { Note } from "./types";

describe("sortConcepts", () => {
  it("orders by centralityRank, keeps stored order on ties, and does not mutate", () => {
    const input = [
      { id: "c", centralityRank: 3 },
      { id: "a", centralityRank: 1 },
      { id: "b1", centralityRank: 2 },
      { id: "b2", centralityRank: 2 },
    ];
    const copy = [...input];
    expect(sortConcepts(input).map((c) => c.id)).toEqual(["a", "b1", "b2", "c"]);
    expect(input).toEqual(copy);
  });
});

describe("hasCoveredConcept", () => {
  it("is false only when no concept is covered", () => {
    expect(hasCoveredConcept([{ covered: false }, { covered: true }])).toBe(true);
    expect(hasCoveredConcept([{ covered: false }, { covered: false }])).toBe(false);
    expect(hasCoveredConcept([])).toBe(false);
  });
});

describe("extractedFromNote", () => {
  const note: Note = {
    noteHash: "a".repeat(64),
    title: "Forelesning 7.final",
    sourceType: "pdf",
    wordCount: 321,
    passages: [{ id: "p1", text: "Første avsnitt." }],
    normalizationVersion: 1,
    currentCacheKey: "k",
    archived: false,
    importanceLevel: 2,
    lastPractisedAt: null,
  };

  it("rebuilds fileName as {title}.{sourceType} with no encoding fallback", () => {
    expect(noteFileName(note)).toBe("Forelesning 7.final.pdf");
    expect(extractedFromNote(note)).toEqual({
      fileName: "Forelesning 7.final.pdf",
      passages: [{ id: "p1", text: "Første avsnitt." }],
      wordCount: 321,
      normalizationVersion: 1,
      encodingFallback: false,
      title: "Forelesning 7.final",
      sourceType: "pdf",
    });
  });

  it("copies the Passages", () => {
    expect(extractedFromNote(note).passages[0]).not.toBe(note.passages[0]);
  });

  it("a pasted Note (Story 3.4): the bare title as file name; title and sourceType paste carried", () => {
    const pasted: Note = { ...note, title: "Kapittel 3. Normalformer", sourceType: "paste" };
    expect(noteFileName(pasted)).toBe("Kapittel 3. Normalformer");
    expect(extractedFromNote(pasted)).toMatchObject({
      fileName: "Kapittel 3. Normalformer",
      title: "Kapittel 3. Normalformer",
      sourceType: "paste",
    });
  });
});

describe("contentLang", () => {
  it("maps und to an empty lang and keeps allow-listed languages", () => {
    expect(contentLang("und")).toBe("");
    expect(contentLang("nb")).toBe("nb");
    expect(contentLang("en")).toBe("en");
    expect(contentLang("xx")).toBe("");
  });
});

describe("passageLabel", () => {
  it("shows p4 as P4", () => {
    expect(passageLabel("p4")).toBe("P4");
    expect(passageLabel("p12")).toBe("P12");
  });
});

describe("splitQuote", () => {
  it("splits around the first exact occurrence", () => {
    expect(splitQuote("abc Quote def Quote", "Quote")).toEqual({ before: "abc ", quote: "Quote", after: " def Quote" });
  });
  it("handles a Quote at the start, at the end and as the whole text", () => {
    expect(splitQuote("Quote rest", "Quote")).toEqual({ before: "", quote: "Quote", after: " rest" });
    expect(splitQuote("rest Quote", "Quote")).toEqual({ before: "rest ", quote: "Quote", after: "" });
    expect(splitQuote("Quote", "Quote")).toEqual({ before: "", quote: "Quote", after: "" });
  });
  it("returns null when the Quote is not found (no fuzzy match) or empty", () => {
    expect(splitQuote("Normalisering er en metode.", "normalisering er")).toBeNull();
    expect(splitQuote("Normalisering", "")).toBeNull();
  });
});
