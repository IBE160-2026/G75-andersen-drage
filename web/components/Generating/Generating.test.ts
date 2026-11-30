// Story 1.9: the time-based Genererer progress (spec Design Notes, D-11).
import { describe, expect, it } from "vitest";
import { buildNoteRecord } from "../../core/noteRecord";
import { extractedFromNote } from "../../core/overview";
import type { Note, VerifiedStudySet } from "../../core/types";
import { canRetry, progressAt, sourceTypeOf } from "./Generating";

describe("progressAt", () => {
  it("rises from 0 to 90 over the first 60 s, then holds at 90", () => {
    expect(progressAt(0)).toBe(0);
    expect(progressAt(30_000)).toBe(45);
    expect(progressAt(60_000)).toBe(90);
    expect(progressAt(89_000)).toBe(90);
  });
});

// Story 1.10: 'Prøv igjen' only where a fresh request can help.
describe("canRetry", () => {
  it("is true for err.generation and err.tooFewItems", () => {
    expect(canRetry("err.generation")).toBe(true);
    expect(canRetry("err.tooFewItems")).toBe(true);
  });

  it("is false for err.noKey and consent.declined", () => {
    expect(canRetry("err.noKey")).toBe(false);
    expect(canRetry("consent.declined")).toBe(false);
  });
});

// Story 3.4: the stored sourceType. A paste has no extension, so without its own sourceType 'Prøv igjen'
// would fail with err.generation.
describe("sourceTypeOf", () => {
  it("a paste and a stored pasted Note rebuilt for 'Prøv igjen': paste", () => {
    expect(sourceTypeOf({ fileName: "Kapittel 3. Normalformer", sourceType: "paste" })).toBe("paste");
    const stored: Note = {
      noteHash: "a".repeat(64),
      title: "Kapittel 3. Normalformer",
      sourceType: "paste",
      wordCount: 200,
      passages: [{ id: "p1", text: "x" }],
      normalizationVersion: 1,
      currentCacheKey: "k",
      archived: false,
      importanceLevel: 2,
      lastPractisedAt: null,
    };
    const rebuilt = extractedFromNote(stored);
    expect(sourceTypeOf(rebuilt)).toBe("paste");
    expect(buildNoteRecord({ ...rebuilt, sourceType: sourceTypeOf(rebuilt)! }, stored.noteHash, { cacheKey: "k" } as VerifiedStudySet)).toMatchObject({
      title: "Kapittel 3. Normalformer",
      sourceType: "paste",
    });
  });

  it("a file: from its name; an unaccepted name: null", () => {
    expect(sourceTypeOf({ fileName: "notat.MD" })).toBe("md");
    expect(sourceTypeOf({ fileName: "Kapittel 3. Normalformer" })).toBeNull();
  });
});
