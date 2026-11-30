// Story 1.9: the Note record (AD-21) and its title (spec I/O matrix, row "title").
import { describe, expect, it } from "vitest";
import { buildNoteRecord, noteTitle, pasteTitle, recordsForMode, TITLE_MAX_CODE_POINTS } from "./noteRecord";
import type { ExtractedNote, VerifiedStudySet } from "./types";

describe("noteTitle", () => {
  it("drops only the last extension", () => {
    expect(noteTitle("Forelesning 7 – normalformer.final.pdf")).toBe("Forelesning 7 – normalformer.final");
    expect(noteTitle("notat.txt")).toBe("notat");
    expect(noteTitle("NOTAT.MD")).toBe("NOTAT");
  });

  it("cuts a long name to 80 code points, not UTF-16 units", () => {
    const long = `${"æ".repeat(79)}😀😀😀.docx`;
    const title = noteTitle(long);
    expect([...title]).toHaveLength(TITLE_MAX_CODE_POINTS);
    expect(title).toBe(`${"æ".repeat(79)}😀`);
    expect(noteTitle(`${"a".repeat(80)}.txt`)).toBe("a".repeat(80));
  });

  it("keeps a name that is only an extension", () => {
    expect(noteTitle(".txt")).toBe(".txt");
  });
});

describe("buildNoteRecord", () => {
  const extracted: ExtractedNote & { sourceType: "pdf" } = {
    fileName: "Forelesning 7.pdf",
    passages: [{ id: "p1", text: "Første avsnitt." }],
    wordCount: 2,
    normalizationVersion: 1,
    encodingFallback: false,
    sourceType: "pdf",
  };
  const set = { cacheKey: "abc:2:m/x" } as VerifiedStudySet;

  it("has the AD-21 fields and defaults", () => {
    expect(buildNoteRecord(extracted, "abc", set)).toEqual({
      noteHash: "abc",
      title: "Forelesning 7",
      sourceType: "pdf",
      wordCount: 2,
      passages: [{ id: "p1", text: "Første avsnitt." }],
      normalizationVersion: 1,
      currentCacheKey: "abc:2:m/x",
      archived: false,
      importanceLevel: 2,
      lastPractisedAt: null,
    });
  });

  it("does not store the extraction-only fields", () => {
    const record = buildNoteRecord(extracted, "abc", set);
    expect(record).not.toHaveProperty("fileName");
    expect(record).not.toHaveProperty("encodingFallback");
  });
});

describe("recordsForMode (Story 1.14)", () => {
  const hash = "f".repeat(64);
  const key = `${hash}:2:anthropic/claude-haiku-5.5`;
  const set = { cacheKey: key, model: "anthropic/claude-haiku-5.5" } as VerifiedStudySet;
  const note = buildNoteRecord(
    {
      fileName: "Smidig utvikling og Scrum.md",
      passages: [{ id: "p1", text: "Første avsnitt." }],
      wordCount: 2,
      normalizationVersion: 1,
      encodingFallback: false,
      sourceType: "md",
    },
    hash,
    set,
  );

  it("live: unchanged", () => {
    const records = recordsForMode("live", note, set);
    expect(records.note).toBe(note);
    expect(records.set).toBe(set);
  });

  it("demo: demo:{noteHash} and demo:{noteHash}:{promptVersion}:{model}, separate from the live keys", () => {
    const records = recordsForMode("demo", note, set);
    expect(records.note.noteHash).toBe(`demo:${hash}`);
    expect(records.note.currentCacheKey).toBe(`demo:${key}`);
    expect(records.set.cacheKey).toBe(`demo:${key}`);
    expect(records.note.title).toBe("Smidig utvikling og Scrum");
    expect(records.set.model).toBe(set.model);
    expect(note.noteHash).toBe(hash);
    expect(set.cacheKey).toBe(key);
  });
});

describe("pasteTitle (Story 3.4)", () => {
  it("is the first non-blank line, whitespace collapsed, dots kept", () => {
    expect(pasteTitle("\n  \n\t Kapittel 3.\t  Normalformer.final  \nresten")).toBe("Kapittel 3. Normalformer.final");
    expect(pasteTitle("notat.txt\r\nmer")).toBe("notat.txt");
    expect(pasteTitle("én linje")).toBe("én linje");
  });

  it("cuts to 80 code points, not UTF-16 units", () => {
    const title = pasteTitle(`${"æ".repeat(79)}😀😀😀\nmer`);
    expect([...title]).toHaveLength(TITLE_MAX_CODE_POINTS);
    expect(title).toBe(`${"æ".repeat(79)}😀`);
  });

  it("does not end in a space after the cut", () => {
    expect(pasteTitle(`${"a".repeat(79)} bcd`)).toBe("a".repeat(79));
  });

  it("is empty for blank text", () => {
    expect(pasteTitle(" \n\t\n")).toBe("");
  });
});

describe("buildNoteRecord with a title (Story 3.4)", () => {
  const set = { cacheKey: "abc:2:m/x" } as VerifiedStudySet;
  const base = { passages: [{ id: "p1", text: "Første avsnitt." }], wordCount: 2, normalizationVersion: 1, encodingFallback: false };

  it("a paste: the given title and sourceType paste, no extension stripped", () => {
    const record = buildNoteRecord(
      { ...base, fileName: "Kapittel 3. Normalformer", title: "Kapittel 3. Normalformer", sourceType: "paste" },
      "abc",
      set,
    );
    expect(record).toMatchObject({ title: "Kapittel 3. Normalformer", sourceType: "paste" });
    expect(record).not.toHaveProperty("fileName");
  });

  it("without a title: from the file name, as before", () => {
    expect(buildNoteRecord({ ...base, fileName: "Forelesning.md", sourceType: "md" }, "abc", set).title).toBe("Forelesning");
  });
});
