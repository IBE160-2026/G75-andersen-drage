// export-simpler-items.ts (Story 3.6): Item IDs from the real verifyStudySet, one entry per verified Item,
// with its own Passage; a Fixture without exported Passages or with a failing Study Set stops the export.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { acceptSimpler } from "../core/simpler";
import type { Passage } from "../core/types";
import { simplerItems, type FixtureInput, type SimplerItemsEntry } from "./export-simpler-items";

const P = (n: number): Passage => ({ id: `p${n}`, text: `Avsnitt ${n} forklarer begrep nummer ${n} grundig for studenten.` });
const PASSAGES = [1, 2, 3, 4, 5].map(P);
const quote = (n: number) => `forklarer begrep nummer ${n} grundig`;
const HASH = "c".repeat(64);

function fixture(): FixtureInput {
  return {
    noteHash: HASH,
    model: "m",
    promptVersion: "2",
    studySet: {
      language: "nb",
      summaryPoints: [1, 2, 3, 4, 5].map((n) => ({ text: `Punkt ${n}.`, passageId: `p${n}`, quote: quote(n) })),
      concepts: [1, 2, 3, 4, 5].map((n) => ({
        name: `Begrep ${n}`,
        centralityRank: n,
        flashcards: [
          // The first card of concept 1 fails the Quote Check: it is left out, and the next keeps ID fc2.
          { front: `F${n}`, back: `B${n}`, passageId: `p${n}`, quote: n === 1 ? "står ikke i avsnittet i det hele tatt" : quote(n) },
          ...(n === 1 ? [{ front: "F1b", back: "B1b", passageId: "p1", quote: quote(1) }] : []),
        ],
        quizQuestions: [{ question: `Q${n}`, options: ["a", "b", "c", "d"], correctIndex: 3, passageId: `p${n}`, quote: quote(n) }],
      })),
    },
  };
}

describe("simplerItems", () => {
  it("one entry per verified Item, with the verified Item ID, its Passage and the request Item", () => {
    const result = simplerItems([fixture()], new Map([[HASH, PASSAGES]]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [entry] = result.entries;
    expect(entry.noteHash).toBe(HASH);
    expect(entry.items.map((i) => i.itemId)).toEqual([
      "k-begrep-1.fc2",
      "k-begrep-1.qq1",
      ...[2, 3, 4, 5].flatMap((n) => [`k-begrep-${n}.fc1`, `k-begrep-${n}.qq1`]),
    ]);
    expect(entry.items[0]).toEqual({ itemId: "k-begrep-1.fc2", passage: PASSAGES[0], item: { question: "F1b", answer: "B1b", quote: quote(1) } });
    expect(entry.items[1].item).toEqual({ question: "Q1", answer: "d", quote: quote(1) });
  });

  it("names a Fixture with no exported Passages, or one that fails verification", () => {
    expect(simplerItems([fixture()], new Map())).toEqual({ ok: false, noteHash: HASH, error: "no exported Passages" });
    const thin = fixture();
    thin.studySet = { ...thin.studySet, concepts: thin.studySet.concepts.slice(0, 2) };
    expect(simplerItems([thin], new Map([[HASH, PASSAGES]]))).toEqual({ ok: false, noteHash: HASH, error: "err.generation" });
  });

  it("the committed Fixtures export to the committed simpler-items.json, whose Item IDs are the Fixtures' simpler keys", () => {
    const exported = JSON.parse(readFileSync(new URL("../../proxy/recordings/passages.json", import.meta.url), "utf8")) as {
      noteHash: string;
      passages: Passage[];
    }[];
    const byNote = new Map(exported.map((e) => [e.noteHash, e.passages] as const));
    // Sorted by Note Hash, as the script reads the Fixture files.
    const fixtures = [...exported].sort((a, b) => a.noteHash.localeCompare(b.noteHash)).map((e) => {
      const f = JSON.parse(readFileSync(new URL(`../../proxy/fixtures/${e.noteHash}.json`, import.meta.url), "utf8"));
      return { noteHash: e.noteHash, studySet: f.studySet, model: f.model, promptVersion: f.promptVersion };
    });
    const result = simplerItems(fixtures, byNote);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // A stale simpler-items.json, or Fixture `simpler` keys that today's verifyStudySet no longer produces, fail here.
    const committed = JSON.parse(readFileSync(new URL("../../proxy/recordings/simpler-items.json", import.meta.url), "utf8"));
    expect(result.entries).toEqual(committed);
    for (const { noteHash, items } of result.entries) {
      const f = JSON.parse(readFileSync(new URL(`../../proxy/fixtures/${noteHash}.json`, import.meta.url), "utf8"));
      expect(new Set(items.map((i) => i.itemId)), noteHash).toEqual(new Set(Object.keys(f.simpler)));
    }
  });
});

describe("recorded Demo Simpler entries (Story 3.6)", () => {
  it("every exported Item has an entry, and every entry passes the browser's accept rule", () => {
    const exported = JSON.parse(readFileSync(new URL("../../proxy/recordings/simpler-items.json", import.meta.url), "utf8")) as SimplerItemsEntry[];
    let accepted = 0;
    let total = 0;
    for (const { noteHash, items } of exported) {
      const fixture = JSON.parse(readFileSync(new URL(`../../proxy/fixtures/${noteHash}.json`, import.meta.url), "utf8"));
      for (const { itemId, passage } of items) {
        total += 1;
        const entry = fixture.simpler[itemId];
        if (entry && acceptSimpler(entry, { passageId: passage.id }, new Map([[passage.id, passage]]))) accepted += 1;
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(accepted).toBe(total);
  });
});
