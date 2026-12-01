// The per-Note reset (Story 3.7, FR-21; split out by epic-3 retro item 20): finds the Notes with an
// unreadable record and deletes all their records. `listNotes` in db.ts sweeps with the first two
// functions. db.ts re-exports `resetNoteIfInvalid`.
import { type Db, withDb } from "./connection";
import { abortQuietly, CHILD_STORES, parseRecord, STORES, type StorageResult } from "./records";

/**
 * Story 3.7 (FR-21): the Note Hashes to reset. A Note is reset when its Note record (keyed by Note Hash) or
 * any row carrying its `noteHash` is present but fails validation after migration, which includes an
 * unknown `schemaVersion`. A child row without a string `noteHash` belongs to no Note and is ignored.
 */
export function invalidNoteHashes(
  noteRows: { key: unknown; value: unknown }[],
  childRows: Record<(typeof CHILD_STORES)[number], unknown[]>,
  setAt: (cacheKey: string) => unknown,
): Set<string> {
  const bad = new Set<string>();
  for (const { key, value } of noteRows) {
    if (typeof key !== "string") continue;
    const note = parseRecord("notes", value);
    if (!note.success) bad.add(key);
    // The current Study Set is found by its key, so an invalid one without the Note's `noteHash` counts too.
    else {
      const set = setAt(note.data.currentCacheKey);
      if (set !== undefined && !parseRecord("studySets", set).success) bad.add(key);
    }
  }
  for (const store of CHILD_STORES) {
    for (const row of childRows[store]) {
      const hash = (row as { noteHash?: unknown } | null)?.noteHash;
      if (typeof hash === "string" && !parseRecord(store, row).success) bad.add(hash);
    }
  }
  return bad;
}

/** Deletes every record of each Note in `hashes` (all four stores), in one `readwrite` transaction. */
export async function deleteNotes(db: Db, hashes: Iterable<string>): Promise<void> {
  const tx = db.transaction([...STORES], "readwrite");
  const done = tx.done;
  const writes: Promise<unknown>[] = [];
  try {
    for (const hash of hashes) {
      writes.push(tx.objectStore("notes").delete(hash));
      for (const store of CHILD_STORES) {
        const keys = await tx.objectStore(store).index("noteHash").getAllKeys(hash);
        for (const key of keys) writes.push(tx.objectStore(store).delete(key));
      }
    }
    await Promise.all([...writes, done]);
  } catch (error) {
    await abortQuietly(tx, [...writes, done]);
    throw error;
  }
}

/**
 * Story 3.7 (Notatoversikt, epic-1 retro R4): when the stored Note, or any row with its `noteHash`, is
 * present but unreadable, deletes all its records in one transaction and resolves to true (`storage.reset`).
 * A missing Note, or one whose records are all valid, writes nothing and resolves to false.
 */
export function resetNoteIfInvalid(noteHash: string): Promise<StorageResult<boolean>> {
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
    const current = parseRecord("notes", note);
    const currentSet = current.success ? await tx.objectStore("studySets").get(current.data.currentCacheKey) : undefined;
    await done;
    if (note === undefined) return { ok: true, value: false };
    const bad = invalidNoteHashes(
      [{ key: noteHash, value: note }],
      { studySets: sets, conceptProgress: progress, rounds },
      () => currentSet,
    );
    if (!bad.has(noteHash)) return { ok: true, value: false };
    await deleteNotes(db, [noteHash]);
    return { ok: true, value: true };
  });
}
