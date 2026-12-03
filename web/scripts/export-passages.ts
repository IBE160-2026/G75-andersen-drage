// Story 1.13, step 1 of the recording (AD-8, AD-12): runs the real extraction pipeline (extract/ + core/)
// on every reference note and writes proxy/recordings/passages.json = [{note, noteHash, passages}].
// proxy/scripts/record_fixtures.py reads only this file; Python never splits or normalizes Note text.
// Story 5.1: also writes proxy/recordings/edge-passages.json, same shape, for the injection edge-case note,
// which proxy/scripts/measure_generation.py uses for the live injection check.
// Usage: `npm run export-passages` (from web/). Prints only counts.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Passage } from "../core/types";
import { extractNote } from "../extract/text";
import { isMain } from "./isMain";

const NOTES_DIR = new URL("../../reference-notes/", import.meta.url);
const OUT_DIR = new URL("../../proxy/recordings/", import.meta.url);

export type ExportEntry = { note: string; noteHash: string; passages: Passage[]; wordCount: number };
/** Edge-case notes for the live injection check (Story 5.1); never recorded as Fixtures. */
export const EDGE_NOTES = ["edge-cases/nb-injeksjon.md"] as const;

export type ExportResult = { ok: true; entries: ExportEntry[] } | { ok: false; note: string; error: string };

/** Extracts each note in order; stops at the first extraction error and names that note. */
export async function exportNotes(names: readonly string[], read: (note: string) => Uint8Array): Promise<ExportResult> {
  const entries: ExportEntry[] = [];
  for (const note of names) {
    const result = await extractNote(note, read(note));
    if (!result.ok) return { ok: false, note, error: result.error };
    entries.push({ note, noteHash: result.noteHash, passages: result.note.passages, wordCount: result.note.wordCount });
  }
  return { ok: true, entries };
}

/** The reference notes: top-level files in reference-notes/ except its README. */
function referenceNoteNames(): string[] {
  return readdirSync(NOTES_DIR)
    .filter((name) => name !== "README.md" && statSync(new URL(name, NOTES_DIR)).isFile())
    .sort();
}

const readNote = (note: string) => new Uint8Array(readFileSync(new URL(note, NOTES_DIR)));

/** Exports `names` into proxy/recordings/<file>; prints counts only. Returns false on an extraction error. */
async function exportTo(file: string, names: readonly string[]): Promise<boolean> {
  const result = await exportNotes(names, readNote);
  if (!result.ok) {
    console.error(`${result.note}: extraction failed (${result.error})`);
    return false;
  }
  for (const { note, passages, wordCount } of result.entries) {
    console.log(`${note}: ${passages.length} Passages, ${wordCount} words`);
  }
  mkdirSync(OUT_DIR, { recursive: true });
  const out = new URL(file, OUT_DIR);
  const entries = result.entries.map(({ note, noteHash, passages }) => ({ note, noteHash, passages }));
  writeFileSync(out, JSON.stringify(entries, null, 2) + "\n", "utf8");
  console.log(`wrote ${fileURLToPath(out)} (${entries.length} notes)`);
  return true;
}

async function main(): Promise<number> {
  if (!(await exportTo("passages.json", referenceNoteNames()))) return 1;
  return (await exportTo("edge-passages.json", EDGE_NOTES)) ? 0 : 1;
}

// Runs only when executed directly (`npm run export-passages`), not when a test imports the module.
if (isMain(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    () => {
      console.error("export-passages: unexpected failure");
      process.exit(1);
    },
  );
}
