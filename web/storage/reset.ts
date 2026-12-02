// The per-Note reset (Story 3.7, FR-21; split out by epic-3 retro item 20; one rule for every path since
// item 17, D-35): finds the Notes to skip and the Notes to reset, and deletes all records of the latter.
// `listNotes` and `saveGeneratedNote` in db.ts use `invalidNoteHashes`; db.ts re-exports `resetNoteIfInvalid`.
import type { IDBPTransaction } from "idb";
import { type Db, withDb } from "./connection";
import {
  abortQuietly,
  CHILD_STORES,
  isNewerRecord,
  parseRecord,
  STORES,
  type StorageResult,
  type StoreName,
  type TorsaDb,
} from "./records";

/** The verdict on the Note Hashes in one read: `skipped` wins over `reset` for the whole Note. */
export type NoteVerdicts = { reset: Set<string>; skipped: Set<string> };

/** Raw `currentCacheKey` of a stored Note row, valid or not; only a string can be looked up. */
function rawCacheKey(value: unknown): string | null {
  const key = (value as { currentCacheKey?: unknown } | null)?.currentCacheKey;
  return typeof key === "string" ? key : null;
}

/**
 * Story 3.7 (FR-21), epic-3 retro item 17 (D-35): the one reset rule.
 * - **Skipped:** a Note with any record newer than this code (`isNewerRecord`): its Note record, its current
 *   Study Set (found by `currentCacheKey`), or any row carrying its `noteHash`. It is left alone: not listed,
 *   not reset, not overwritten.
 * - **Reset:** otherwise, a Note whose Note record or any row with its `noteHash` is present but fails
 *   validation after migration, or a valid Note whose current Study Set is missing or invalid.
 * A child row without a string `noteHash` belongs to no Note and is ignored. `setAt` returns the stored
 * row at a cache key (undefined when none).
 */
export function invalidNoteHashes(
  noteRows: { key: unknown; value: unknown }[],
  childRows: Record<(typeof CHILD_STORES)[number], unknown[]>,
  setAt: (cacheKey: string) => unknown,
): NoteVerdicts {
  const reset = new Set<string>();
  const skipped = new Set<string>();
  for (const { key, value } of noteRows) {
    if (typeof key !== "string") continue;
    const cacheKey = rawCacheKey(value);
    // The current Study Set is found by its key, so one without the Note's `noteHash` counts too.
    const set = cacheKey === null ? undefined : setAt(cacheKey);
    if (isNewerRecord(value) || isNewerRecord(set)) {
      skipped.add(key);
      continue;
    }
    const note = parseRecord("notes", value);
    if (!note.success || !parseRecord("studySets", set).success) reset.add(key);
  }
  for (const store of CHILD_STORES) {
    for (const row of childRows[store]) {
      const hash = (row as { noteHash?: unknown } | null)?.noteHash;
      if (typeof hash !== "string") continue;
      if (isNewerRecord(row)) skipped.add(hash);
      else if (!parseRecord(store, row).success) reset.add(hash);
    }
  }
  for (const hash of skipped) reset.delete(hash);
  return { reset, skipped };
}

/** A `readwrite` transaction over all four stores. */
export type AllStoresWriteTx = IDBPTransaction<TorsaDb, StoreName[], "readwrite">;

/**
 * Queues the delete of every record of the Note `hash` (all four stores) in `tx`, pushing each request onto
 * `writes`. Used by `deleteNotes` and (Story 4.5) by `importNote`, which puts the file's records after it.
 */
export async function queueNoteDeletes(tx: AllStoresWriteTx, hash: string, writes: Promise<unknown>[]): Promise<void> {
  writes.push(tx.objectStore("notes").delete(hash));
  for (const store of CHILD_STORES) {
    const keys = await tx.objectStore(store).index("noteHash").getAllKeys(hash);
    for (const key of keys) writes.push(tx.objectStore(store).delete(key));
  }
}

/** Deletes every record of each Note in `hashes` (all four stores), in one `readwrite` transaction. */
export async function deleteNotes(db: Db, hashes: Iterable<string>): Promise<void> {
  const tx: AllStoresWriteTx = db.transaction([...STORES], "readwrite");
  const done = tx.done;
  const writes: Promise<unknown>[] = [];
  try {
    for (const hash of hashes) await queueNoteDeletes(tx, hash, writes);
    await Promise.all([...writes, done]);
  } catch (error) {
    await abortQuietly(tx, [...writes, done]);
    throw error;
  }
}

/** What `resetNoteIfInvalid` did: deleted the Note's records, left a newer Note alone, or found nothing to do. */
export type NoteResetOutcome = "reset" | "skipped" | "kept";

/**
 * Story 3.7 (Notatoversikt, epic-1 retro R4), epic-3 retro item 17: applies `invalidNoteHashes` to one Note.
 * `"reset"`: all its records were deleted in one transaction (`storage.reset`). `"skipped"`: a record is newer
 * than this code; nothing written. `"kept"`: the Note is missing, or valid with its current set; nothing written.
 */
export function resetNoteIfInvalid(noteHash: string): Promise<StorageResult<NoteResetOutcome>> {
  return withDb(async (db) => {
    const tx = db.transaction([...STORES], "readonly");
    const done = tx.done;
    done.catch(() => {});
    const [note, sets, progress, rounds] = await Promise.all([
      tx.objectStore("notes").get(noteHash),
      tx.objectStore("studySets").index("noteHash").getAll(noteHash),
      tx.objectStore("conceptProgress").index("noteHash").getAll(noteHash),
      tx.objectStore("rounds").index("noteHash").getAll(noteHash),
    ]);
    const cacheKey = rawCacheKey(note);
    const currentSet = cacheKey === null ? undefined : await tx.objectStore("studySets").get(cacheKey);
    await done;
    if (note === undefined) return { ok: true, value: "kept" };
    const { reset, skipped } = invalidNoteHashes(
      [{ key: noteHash, value: note }],
      { studySets: sets, conceptProgress: progress, rounds },
      () => currentSet,
    );
    if (skipped.has(noteHash)) return { ok: true, value: "skipped" };
    if (!reset.has(noteHash)) return { ok: true, value: "kept" };
    await deleteNotes(db, [noteHash]);
    return { ok: true, value: "reset" };
  });
}
