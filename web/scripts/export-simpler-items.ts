// Story 3.6, step 1 of the Simpler recording (AD-9, AD-12): runs the real `verifyStudySet` on each Demo
// Fixture's raw `studySet` with the exported Passages (proxy/recordings/passages.json) and writes
// proxy/recordings/simpler-items.json = [{noteHash, items: [{itemId, passage, item}]}], one entry per
// verified Flashcard and Quiz Question. `record_fixtures.py --simpler` reads only this file; Python never
// computes Item IDs. Usage: `npm run export-simpler-items` (from web/). Prints only counts.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { simplerRequestItem, type SimplerRequestItem } from "../core/simpler";
import type { Passage, RawStudySet } from "../core/types";
import { verifyStudySet } from "../core/verifyStudySet";
import { isMain } from "./isMain";

const RECORDINGS_DIR = new URL("../../proxy/recordings/", import.meta.url);
const FIXTURES_DIR = new URL("../../proxy/fixtures/", import.meta.url);

/** The Fixture fields this step reads (`{studySet, simpler, model, promptVersion}`). */
export type FixtureInput = { noteHash: string; studySet: Omit<RawStudySet, "model" | "promptVersion">; model: string; promptVersion: string };
export type SimplerItemEntry = { itemId: string; passage: Passage; item: SimplerRequestItem };
export type SimplerItemsEntry = { noteHash: string; items: SimplerItemEntry[] };
export type SimplerItemsResult = { ok: true; entries: SimplerItemsEntry[] } | { ok: false; noteHash: string; error: string };

/**
 * The verified Items of each Fixture's raw draft (`verifyStudySet`). Not exactly what Demo Mode shows: since
 * D-43 the Proxy keeps only the 15 best-ranked concepts, so for a draft with more than 15 this also lists Items
 * of concepts Demo Mode never shows. Stops at the first Fixture with no exported Passages or a Study Set that
 * fails verification, and names it.
 */
export function simplerItems(
  fixtures: readonly FixtureInput[],
  passagesByNote: ReadonlyMap<string, readonly Passage[]>,
): SimplerItemsResult {
  const entries: SimplerItemsEntry[] = [];
  for (const fixture of fixtures) {
    const passages = passagesByNote.get(fixture.noteHash);
    if (!passages) return { ok: false, noteHash: fixture.noteHash, error: "no exported Passages" };
    const raw: RawStudySet = { ...fixture.studySet, model: fixture.model, promptVersion: fixture.promptVersion };
    const verified = verifyStudySet(raw, passages);
    if (!verified.ok) return { ok: false, noteHash: fixture.noteHash, error: verified.code };
    const byId = new Map(passages.map((p) => [p.id, p] as const));
    const items = verified.set.concepts.flatMap((concept) =>
      [...concept.flashcards, ...concept.quizQuestions].map((item) => {
        const passage = byId.get(item.passageId)!; // the Quote Check found it
        return { itemId: item.id, passage: { id: passage.id, text: passage.text }, item: simplerRequestItem(item) };
      }),
    );
    entries.push({ noteHash: fixture.noteHash, items });
  }
  return { ok: true, entries };
}

function readJson(url: URL): unknown {
  return JSON.parse(readFileSync(url, "utf8"));
}

function main(): number {
  const exported = readJson(new URL("passages.json", RECORDINGS_DIR)) as { noteHash: string; passages: Passage[] }[];
  const passagesByNote = new Map(exported.map((e) => [e.noteHash, e.passages] as const));
  const fixtures = readdirSync(FIXTURES_DIR)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const fixture = readJson(new URL(name, FIXTURES_DIR)) as Omit<FixtureInput, "noteHash">;
      return { noteHash: name.slice(0, -".json".length), studySet: fixture.studySet, model: fixture.model, promptVersion: fixture.promptVersion };
    });
  const result = simplerItems(fixtures, passagesByNote);
  if (!result.ok) {
    console.error(`${result.noteHash.slice(0, 12)}: ${result.error}`);
    return 1;
  }
  for (const { noteHash, items } of result.entries) console.log(`${noteHash.slice(0, 12)}: ${items.length} Items`);
  const out = new URL("simpler-items.json", RECORDINGS_DIR);
  writeFileSync(out, JSON.stringify(result.entries, null, 2) + "\n", "utf8");
  console.log(`wrote ${fileURLToPath(out)} (${result.entries.length} Fixtures)`);
  return 0;
}

// Runs only when executed directly (`npm run export-simpler-items`), not when a test imports the module.
if (isMain(import.meta.url)) {
  try {
    process.exit(main());
  } catch {
    console.error("export-simpler-items: unexpected failure");
    process.exit(1);
  }
}
