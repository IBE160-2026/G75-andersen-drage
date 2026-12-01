// IndexedDB records (AD-10, AD-21). This module and settings.ts are the only code that touches
// browser storage. Every function here resolves to a result and never throws to React.
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { z } from "zod";
import type { ConceptProgress, MasteryState, Round, RoundAnswer, RoundComposition } from "../core/round";
import type { Note, VerifiedStudySet } from "../core/types";
import { createMemoryDb } from "./memoryDb";
import { migrateRecord } from "./migrate";

export const DB_NAME = "torsa";
export const DB_VERSION = 1;
export const RECORD_SCHEMA_VERSION = 1;

/** All four AD-21 stores exist from version 1; `conceptProgress` and `rounds` are filled by Epic 2. */
export const STORES = ["notes", "studySets", "conceptProgress", "rounds"] as const;
export type StoreName = (typeof STORES)[number];

const KEY_PATHS: Record<StoreName, string | string[]> = {
  notes: "noteHash",
  studySets: "cacheKey",
  conceptProgress: ["noteHash", "keyConceptId"],
  rounds: "roundId",
};

// ---- Record schemas (validated on read). Unknown top-level fields are kept, as in settings.ts. ----

const PassageSchema = z.object({ id: z.string(), text: z.string() });
const QuoteRef = { passageId: z.string(), quote: z.string() };
const QuizQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().int(),
  ...QuoteRef,
});

export const NoteRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  noteHash: z.string().min(1),
  title: z.string(),
  sourceType: z.enum(["txt", "md", "docx", "pdf", "paste"]),
  wordCount: z.number().int().nonnegative(),
  passages: z.array(PassageSchema),
  normalizationVersion: z.number().int(),
  currentCacheKey: z.string().min(1),
  archived: z.boolean(),
  importanceLevel: z.number().int().min(1).max(3),
  lastPractisedAt: z.string().nullable(),
});

export const StudySetRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  noteHash: z.string().min(1),
  cacheKey: z.string().min(1),
  model: z.string(),
  promptVersion: z.string(),
  language: z.string(),
  summaryPoints: z.array(z.object({ id: z.string(), text: z.string(), ...QuoteRef })),
  concepts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      centralityRank: z.number().int(),
      covered: z.boolean(),
      flashcards: z.array(z.object({ id: z.string(), front: z.string(), back: z.string(), ...QuoteRef })),
      quizQuestions: z.array(QuizQuestionSchema),
    }),
  ),
});

/** ISO 8601 UTC (`…Z`): `lastShownAt` is compared as a string, so the format must be fixed. */
const Timestamp = z.iso.datetime();

export const ConceptProgressRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  noteHash: z.string().min(1),
  keyConceptId: z.string().min(1),
  state: z.enum(["new", "shaky", "known"]),
  lastShownAt: Timestamp.nullable(),
  lastUsedQuizQuestionId: z.string().nullable(),
});

export const RoundRecordSchema = z.looseObject({
  schemaVersion: z.literal(RECORD_SCHEMA_VERSION),
  roundId: z.string().min(1),
  noteHash: z.string().min(1),
  cacheKey: z.string().min(1),
  number: z.number().int().positive(),
  review: z.boolean(),
  conceptIds: z.array(z.string()),
  itemIds: z.array(z.string()),
  optionOrder: z.record(z.string(), z.array(z.number().int().nonnegative())),
  // A Flashcard mark (Story 2.2) or a Quiz answer (Story 2.3, `choice` = the original option index).
  answers: z.array(
    z.union([
      z.looseObject({ itemId: z.string(), knew: z.boolean(), answeredAt: Timestamp }),
      z.looseObject({ itemId: z.string(), choice: z.number().int().nonnegative(), answeredAt: Timestamp }),
    ]),
  ),
  status: z.enum(["active", "complete", "abandoned"]),
  startedAt: Timestamp,
  completedAt: Timestamp.nullable(),
  // Story 3.3 (F1): the Round's own copy of its Quiz Questions, in Round order. Optional, so no
  // schemaVersion bump; a Round stored before 3.3 has none and reads its questions from the Study Set.
  quizQuestions: z.array(QuizQuestionSchema).optional(),
  // Story 4.6 (D-34): true on a Panic Round. Optional, so no schemaVersion bump; older Rounds have none.
  panic: z.boolean().optional(),
});

export type NoteRecord = Note & { schemaVersion: typeof RECORD_SCHEMA_VERSION };
export type StudySetRecord = VerifiedStudySet & { schemaVersion: typeof RECORD_SCHEMA_VERSION; noteHash: string };
export type ConceptProgressRecord = ConceptProgress & { schemaVersion: typeof RECORD_SCHEMA_VERSION };
export type RoundRecord = Round & { schemaVersion: typeof RECORD_SCHEMA_VERSION };

// Compile-time: the schemas' output is the stored shape, so a field added to core/types.ts must be added here.
const _noteSchemaMatches: z.ZodType<NoteRecord> = NoteRecordSchema;
const _studySetSchemaMatches: z.ZodType<StudySetRecord> = StudySetRecordSchema;
const _progressSchemaMatches: z.ZodType<ConceptProgressRecord> = ConceptProgressRecordSchema;
const _roundSchemaMatches: z.ZodType<RoundRecord> = RoundRecordSchema;
void _noteSchemaMatches;
void _studySetSchemaMatches;
void _progressSchemaMatches;
void _roundSchemaMatches;

interface TorsaDb extends DBSchema {
  notes: { key: string; value: NoteRecord; indexes: { noteHash: string } };
  studySets: { key: string; value: StudySetRecord; indexes: { noteHash: string } };
  conceptProgress: { key: [string, string]; value: ConceptProgressRecord; indexes: { noteHash: string } };
  rounds: { key: string; value: RoundRecord; indexes: { noteHash: string } };
}

const SCHEMAS = {
  notes: NoteRecordSchema,
  studySets: StudySetRecordSchema,
  conceptProgress: ConceptProgressRecordSchema,
  rounds: RoundRecordSchema,
} as const;

/** Story 3.7 (AD-10): every stored row is migrated to the current `schemaVersion`, then validated. */
type RecordOf = { notes: NoteRecord; studySets: StudySetRecord; conceptProgress: ConceptProgressRecord; rounds: RoundRecord };

function parseRecord<S extends StoreName>(store: S, row: unknown): z.ZodSafeParseResult<RecordOf[S]> {
  const schema = SCHEMAS[store] as unknown as z.ZodType<RecordOf[S]>;
  return schema.safeParse(migrateRecord(store, row, RECORD_SCHEMA_VERSION));
}

/** Message keys only (AD-16). A failed read or write is shown as `err.generation`. */
export type StorageResult<T> = { ok: true; value: T } | { ok: false; code: "err.generation" };
const FAILED = { ok: false, code: "err.generation" } as const;
/** Same shape as FAILED; `withDb` tells them apart by identity and switches to memory (Story 3.7). */
const QUOTA = { ok: false, code: "err.generation" } as const;

function isQuota(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { name?: unknown }).name === "QuotaExceededError";
}

/** A failed transaction's result: QUOTA when the disk is full (the error or the transaction's own error). */
function failure(error: unknown, tx?: { error?: unknown }): typeof FAILED | typeof QUOTA {
  let txError: unknown = null;
  try {
    txError = tx?.error ?? null;
  } catch {
    // Reading `error` on a live transaction can throw in some engines.
  }
  return isQuota(error) || isQuota(txError) ? QUOTA : FAILED;
}

/** Opens (and on first use creates) the database. Rejects when IndexedDB is missing or blocked. */
export function openDb(): Promise<IDBPDatabase<TorsaDb>> {
  if (typeof globalThis.indexedDB === "undefined") return Promise.reject(new Error("indexedDB unavailable"));
  return openDB<TorsaDb>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        for (const name of STORES) {
          const store = db.createObjectStore(name, { keyPath: KEY_PATHS[name] });
          store.createIndex("noteHash", "noteHash");
        }
      }
    },
  });
}

// ---- Story 3.7 (FR-21): in-memory fallback for the rest of the page's life. ----

type Db = IDBPDatabase<TorsaDb>;

/** Set once, on the first failure; never cleared (outside tests). */
let memory: Promise<Db> | null = null;
const listeners = new Set<() => void>();

/** True once records live in memory only: progress is lost on reload (`storage.unavailable`). */
export function isStorageUnavailable(): boolean {
  return memory !== null;
}

/** Calls `listener` when storage switches to memory. Returns the unsubscribe function. */
export function subscribeStorage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tests only: back to IndexedDB, with an empty memory. */
export function __resetStorageForTests(): void {
  memory = null;
}

/**
 * Switches to memory (once). With `from` (a quota error), every stored record is copied first, so stored
 * Notes stay usable for the session; if the copy fails, memory starts empty.
 */
function useMemory(from: Db | null): Promise<Db> {
  if (memory) return memory;
  memory = (async () => {
    const mem = createMemoryDb<StoreName>(KEY_PATHS);
    if (from) {
      try {
        const tx = from.transaction([...STORES], "readonly");
        const rows = await Promise.all(STORES.map((name) => tx.objectStore(name).getAll()));
        await tx.done;
        STORES.forEach((name, i) => mem.load(name, rows[i]));
      } catch {
        // Start empty.
      }
    }
    return asDb(mem);
  })();
  for (const listener of listeners) listener();
  return memory;
}

/** The memory database implements the part of `IDBPDatabase` this module uses. */
function asDb(mem: unknown): Db {
  return mem as unknown as Db;
}

async function runOn<T>(db: Db, run: (db: Db) => Promise<StorageResult<T>>): Promise<StorageResult<T>> {
  try {
    return await run(db);
  } catch (error) {
    return failure(error);
  }
}

/**
 * Runs `run` on IndexedDB, or on memory once storage has failed: when IndexedDB cannot be opened, or a
 * transaction fails with a quota error (then `run` is retried once on memory). Never throws.
 */
async function withDb<T>(run: (db: Db) => Promise<StorageResult<T>>): Promise<StorageResult<T>> {
  if (memory) return runOn(await memory, run);
  let db: Db;
  try {
    db = await openDb();
  } catch {
    return runOn(await useMemory(null), run);
  }
  try {
    const result = await runOn(db, run);
    if (result !== QUOTA) return result;
    const mem = await useMemory(db);
    return runOn(mem, run);
  } finally {
    db.close();
  }
}

/** Opens storage once (the app shell calls it on mount), so a missing IndexedDB is reported on any screen. */
export function checkStorage(): Promise<StorageResult<void>> {
  return withDb(async () => ({ ok: true, value: undefined }));
}

/**
 * Writes the Note and its Study Set in one `readwrite` transaction (AD-21). A first save writes both as
 * given. When a valid Note is already stored under the same key, the Study Set is replaced (AD-21 ›
 * "Replacing a Study Set"): the stored `title`, `importanceLevel` and `lastPractisedAt` are kept,
 * and `sourceType` with the title (epic-3 retro item 19: a file Note re-supplied by paste, or the reverse,
 * keeps its file name whole),
 * `archived` becomes false (Story 3.3: re-supplying an archived Note restores it), and everything else
 * comes from `note`; every other `studySets` record of the Note (the old set
 * when the cache key changed, and any earlier orphan) is deleted; the Note's `conceptProgress` rows for
 * concept IDs not in `set` are deleted (the others stay unchanged); and every valid `active` Round of the
 * Note becomes `abandoned` (answers kept), same cache key or not, since the replaced Items may be gone.
 * A stored Note that fails validation is treated as missing: it is overwritten, and (Story 3.7) its other
 * `studySets`, `conceptProgress` and `rounds` rows are deleted, as a reset would.
 * If any request fails, the transaction is aborted: nothing changes.
 */
export function saveGeneratedNote(note: Note, set: VerifiedStudySet): Promise<StorageResult<void>> {
  const fresh: NoteRecord = { ...note, schemaVersion: RECORD_SCHEMA_VERSION };
  const setRecord: StudySetRecord = { ...set, schemaVersion: RECORD_SCHEMA_VERSION, noteHash: note.noteHash };
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "studySets", "conceptProgress", "rounds"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const noteStore = tx.objectStore("notes");
      const setStore = tx.objectStore("studySets");
      const progressStore = tx.objectStore("conceptProgress");
      const roundStore = tx.objectStore("rounds");
      const parsed = parseRecord("notes", await noteStore.get(note.noteHash));

      if (!parsed.success) {
        // Story 3.7: the stored Note is unreadable, so its old rows are dropped with it; otherwise the next
        // sweep would find an invalid leftover row and reset the Note just saved.
        const [setKeys, progressKeys, roundKeys] = await Promise.all([
          setStore.index("noteHash").getAllKeys(note.noteHash),
          progressStore.index("noteHash").getAllKeys(note.noteHash),
          roundStore.index("noteHash").getAllKeys(note.noteHash),
        ]);
        for (const key of setKeys) if (key !== set.cacheKey) writes.push(setStore.delete(key));
        for (const key of progressKeys) writes.push(progressStore.delete(key));
        for (const key of roundKeys) writes.push(roundStore.delete(key));
        writes.push(noteStore.put(fresh));
      } else {
        const { title, sourceType, importanceLevel, lastPractisedAt } = parsed.data;
        const [setKeys, progressKeys, noteRounds] = await Promise.all([
          setStore.index("noteHash").getAllKeys(note.noteHash),
          progressStore.index("noteHash").getAllKeys(note.noteHash),
          roundStore.index("noteHash").getAll(note.noteHash),
        ]);
        writes.push(noteStore.put({ ...fresh, title, sourceType, archived: false, importanceLevel, lastPractisedAt }));
        for (const key of setKeys) {
          if (key !== set.cacheKey) writes.push(setStore.delete(key));
        }
        const conceptIds = new Set(set.concepts.map((c) => c.id));
        for (const key of progressKeys) {
          if (!conceptIds.has(key[1])) writes.push(progressStore.delete(key));
        }
        for (const row of noteRounds) {
          const round = parseRecord("rounds", row);
          if (round.success && round.data.status === "active") {
            writes.push(roundStore.put({ ...round.data, status: "abandoned" }));
          }
        }
      }
      writes.push(setStore.put(setRecord));
      await Promise.all([...writes, done]);
      return { ok: true, value: undefined };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/**
 * Story 3.3 (FR-4): reopens a stored Note without a request. A hit is a valid Note under `noteKey` whose
 * current Study Set is valid and, when `cacheKey` is given (live), whose `currentCacheKey` equals it; a
 * `null` key (Demo) matches whatever key the Fixture gave. On a hit the Note gets `archived: false` in the
 * same `readwrite` transaction and nothing else changes; resolves to true. A miss writes nothing and
 * resolves to false. Unreadable storage → not ok (the caller treats it as a miss).
 */
export function reopenStoredNote(noteKey: string, cacheKey: string | null): Promise<StorageResult<boolean>> {
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "studySets"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const noteStore = tx.objectStore("notes");
      const note = parseRecord("notes", await noteStore.get(noteKey));
      const hit =
        note.success &&
        (cacheKey === null || note.data.currentCacheKey === cacheKey) &&
        parseRecord("studySets", await tx.objectStore("studySets").get(note.data.currentCacheKey)).success;
      if (hit && note.data.archived) writes.push(noteStore.put({ ...note.data, archived: false }));
      await Promise.all([...writes, done]);
      return { ok: true, value: hit };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/**
 * A put can throw synchronously (DataError, DataCloneError) without aborting the transaction, so abort it
 * here; nothing it queued is then written. Silences the pending requests, which reject on abort.
 */
async function abortQuietly(tx: { abort(): void; done: Promise<void> }, pending: Promise<unknown>[]): Promise<void> {
  for (const p of pending) p.catch(() => {});
  try {
    tx.abort();
  } catch {
    // Already aborted or finished.
  }
  await tx.done.catch(() => {});
}

/** The stored Note, validated. Missing, invalid or unreadable → not ok. */
export function readNote(noteHash: string): Promise<StorageResult<NoteRecord>> {
  return withDb(async (db) => {
    const parsed = parseRecord("notes", await db.get("notes", noteHash));
    return parsed.success ? { ok: true, value: parsed.data } : FAILED;
  });
}

/** One 'Dine notater' row's records (Story 3.2): what `core/readiness` needs, never a stored score. */
export type NoteListEntry = {
  note: NoteRecord;
  /** The current Study Set's concepts (`currentCacheKey`), or null when the set is missing or invalid. */
  concepts: Pick<StudySetRecord["concepts"][number], "id" | "covered">[] | null;
  /** The Note's valid `conceptProgress` rows; an invalid row is left out. */
  progress: Pick<ConceptProgressRecord, "keyConceptId" | "state">[];
};

/** 'Dine notater' (Story 3.1): the entries, and how many Notes were reset because a record was unreadable. */
export type NoteList = { entries: NoteListEntry[]; reset: number };

const CHILD_STORES = ["studySets", "conceptProgress", "rounds"] as const;

/**
 * Story 3.7 (FR-21): the Note Hashes to reset. A Note is reset when its Note record (keyed by Note Hash) or
 * any row carrying its `noteHash` is present but fails validation after migration, which includes an
 * unknown `schemaVersion`. A child row without a string `noteHash` belongs to no Note and is ignored.
 */
function invalidNoteHashes(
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
async function deleteNotes(db: Db, hashes: Iterable<string>): Promise<void> {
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
 * Story 3.1 ('Dine notater'): every valid, non-archived stored Note, live and `demo:` alike, in store order.
 * Story 3.2: each entry also carries its Study Set's concepts and its progress rows (no Proxy call), so the
 * row can show its Readiness Score. Story 3.7: the read also sweeps every Note: a Note with an unreadable
 * record (`invalidNoteHashes`) is deleted with all its records, left out of the list and counted in
 * `reset` (`storage.reset`). If that delete fails, the Notes are still left out and `reset` is 0.
 * Unreadable storage → not ok.
 */
export function listNotes(): Promise<StorageResult<NoteList>> {
  return withDb(async (db) => {
    const tx = db.transaction([...STORES], "readonly");
    // Captured up front and awaited with the reads, so a failed request leaves no unhandled rejection.
    const done = tx.done;
    done.catch(() => {});
    const [noteKeys, noteValues, sets, progress, rounds] = await Promise.all([
      tx.objectStore("notes").getAllKeys(),
      tx.objectStore("notes").getAll(),
      tx.objectStore("studySets").getAll(),
      tx.objectStore("conceptProgress").getAll(),
      tx.objectStore("rounds").getAll(),
      done,
    ]);
    const noteRows = noteKeys.map((key, i) => ({ key, value: noteValues[i] }));
    const setsByKey = new Map<unknown, unknown>(sets.map((set) => [(set as { cacheKey?: unknown }).cacheKey, set]));
    const bad = invalidNoteHashes(noteRows, { studySets: sets, conceptProgress: progress, rounds }, (k) => setsByKey.get(k));

    let reset = 0;
    if (bad.size > 0) {
      const existing = new Set(noteKeys);
      try {
        await deleteNotes(db, bad);
        reset = [...bad].filter((hash) => existing.has(hash)).length;
      } catch (error) {
        if (failure(error) === QUOTA) throw error;
      }
    }

    const entries = noteRows.flatMap(({ key, value }): NoteListEntry[] => {
      if (typeof key !== "string" || bad.has(key)) return [];
      const parsed = parseRecord("notes", value);
      if (!parsed.success || parsed.data.archived) return [];
      const note = parsed.data;
      const parsedSet = parseRecord("studySets", setsByKey.get(note.currentCacheKey));
      const rows = validRows(progress.filter((row) => (row as { noteHash?: unknown }).noteHash === note.noteHash));
      return [
        {
          note,
          concepts: parsedSet.success ? parsedSet.data.concepts.map(({ id, covered }) => ({ id, covered })) : null,
          progress: rows.map(({ keyConceptId, state }) => ({ keyConceptId, state })),
        },
      ];
    });
    return { ok: true, value: { entries, reset } };
  });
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

/** The stored Study Set for `cacheKey`, validated. Missing, invalid or unreadable → not ok. */
export function readStudySet(cacheKey: string): Promise<StorageResult<StudySetRecord>> {
  return withDb(async (db) => {
    const parsed = parseRecord("studySets", await db.get("studySets", cacheKey));
    return parsed.success ? { ok: true, value: parsed.data } : FAILED;
  });
}

/** The Note's valid `conceptProgress` rows; an invalid row is left out (it reads as `new`). */
export function readConceptProgress(noteHash: string): Promise<StorageResult<ConceptProgressRecord[]>> {
  return withDb(async (db) => {
    const rows = await db.getAllFromIndex("conceptProgress", "noteHash", noteHash);
    return { ok: true, value: validRows(rows) };
  });
}

function validRows(rows: unknown[]): ConceptProgressRecord[] {
  return rows.flatMap((row) => {
    const parsed = parseRecord("conceptProgress", row);
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * Story 3.5 (FR-15): the Note's interrupted Round: its valid `active` Round with ≥ 1 answer, the newest
 * `startedAt` when there are several; null when there is none. An invalid row is skipped. Whether its Items
 * still resolve in the shown Study Set is the caller's check (`core/roundItems` › `itemsResolve`).
 */
export function readInterruptedRound(noteHash: string): Promise<StorageResult<RoundRecord | null>> {
  return withDb(async (db) => {
    const rows = await db.getAllFromIndex("rounds", "noteHash", noteHash);
    let newest: RoundRecord | null = null;
    for (const row of rows) {
      const parsed = parseRecord("rounds", row);
      if (!parsed.success || parsed.data.status !== "active" || parsed.data.answers.length === 0) continue;
      if (!newest || parsed.data.startedAt > newest.startedAt) newest = parsed.data;
    }
    return { ok: true, value: newest };
  });
}

/**
 * Story 2.1 (AD-21): stores a composed Round in one `readwrite` transaction. Every eligible concept
 * without a valid row gets one as `new`; each included concept (`round.conceptIds`) gets `lastShownAt` =
 * `startedAt` and, when it has a Quiz Question (`usedQuizQuestionIds`), `lastUsedQuizQuestionId`. The Round's `number` is the Note's Round count + 1,
 * and any other `active` Round of the Note becomes `abandoned`. If any write fails, nothing is written.
 * Story 3.5 (F2a): the Note's `currentCacheKey` must equal `round.cacheKey` inside the same transaction
 * (another tab may have replaced the Study Set); otherwise, or with a missing or invalid Note, nothing is
 * written and the start fails.
 */
export function startRound(composition: RoundComposition): Promise<StorageResult<RoundRecord>> {
  const { round, eligibleConceptIds, usedQuizQuestionIds } = composition;
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "conceptProgress", "rounds"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const note = parseRecord("notes", await tx.objectStore("notes").get(round.noteHash));
      if (!note.success || note.data.currentCacheKey !== round.cacheKey) throw new Error("cacheKey");
      const progressStore = tx.objectStore("conceptProgress");
      const roundStore = tx.objectStore("rounds");
      const [rows, noteRounds] = await Promise.all([
        progressStore.index("noteHash").getAll(round.noteHash),
        roundStore.index("noteHash").getAll(round.noteHash),
      ]);
      const existing = new Map(validRows(rows).map((row) => [row.keyConceptId, row]));
      const includedIds = new Set(round.conceptIds);

      for (const keyConceptId of eligibleConceptIds) {
        const stored = existing.get(keyConceptId);
        const included = includedIds.has(keyConceptId);
        if (stored && !included) continue;
        const base: ConceptProgressRecord = stored ?? {
          schemaVersion: RECORD_SCHEMA_VERSION,
          noteHash: round.noteHash,
          keyConceptId,
          state: "new",
          lastShownAt: null,
          lastUsedQuizQuestionId: null,
        };
        const row: ConceptProgressRecord = included
          ? {
              ...base,
              lastShownAt: round.startedAt,
              lastUsedQuizQuestionId: usedQuizQuestionIds[keyConceptId] ?? base.lastUsedQuizQuestionId,
            }
          : base;
        writes.push(progressStore.put(row));
      }

      for (const other of noteRounds) {
        if (other.status === "active" && other.roundId !== round.roundId) {
          writes.push(roundStore.put({ ...other, status: "abandoned" }));
        }
      }
      const record: RoundRecord = { ...round, number: noteRounds.length + 1, schemaVersion: RECORD_SCHEMA_VERSION };
      writes.push(roundStore.put(record));
      await Promise.all([...writes, done]);
      return { ok: true, value: record };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/** The stored Round, validated. Missing, invalid or unreadable → not ok. */
export function readRound(roundId: string): Promise<StorageResult<RoundRecord>> {
  return withDb(async (db) => {
    const parsed = parseRecord("rounds", await db.get("rounds", roundId));
    return parsed.success ? { ok: true, value: parsed.data } : FAILED;
  });
}

export type FlashcardMark = {
  roundId: string;
  /** The Flashcard's Item ID; must be the Round's next unanswered Item. */
  itemId: string;
  keyConceptId: string;
  knew: boolean;
  /** The concept's new Mastery State (`core/mastery.ts` › `updateMastery`). */
  state: MasteryState;
  /** ISO 8601 UTC. */
  answeredAt: string;
};

export type QuizAnswerInput = {
  roundId: string;
  /** The Quiz Question's Item ID; must be the Round's next unanswered Item. */
  itemId: string;
  keyConceptId: string;
  /** The chosen option's original index (into the Study Set's `options`, not the display order). */
  choice: number;
  /** The concept's new Mastery State (`core/mastery.ts` › `updateMastery`). */
  state: MasteryState;
  /** ISO 8601 UTC. */
  answeredAt: string;
};

export type MarkResult = { round: RoundRecord; progress: ConceptProgressRecord };

type AnswerWrite = {
  roundId: string;
  itemId: string;
  keyConceptId: string;
  state: MasteryState;
  answeredAt: string;
  /** `.fc` or `.qq`: the Item ID must be `{keyConceptId}{kind}{n}`. */
  kind: ".fc" | ".qq";
  answer: RoundAnswer;
  /** Extra check against the stored Round (the Quiz `choice` range); false rejects. */
  valid?: (round: RoundRecord) => boolean;
};

/**
 * The shared answer transaction (AD-21 › Answering): appends `answer` to the Round's `answers` and puts
 * the concept's `conceptProgress` row with `state` (its other fields kept; a missing or invalid row is
 * created), in one `readwrite` transaction. When the answer is the Round's last Item, the Round becomes
 * `complete` with `completedAt` = `answeredAt` in the same transaction, and the Note's `lastPractisedAt`
 * becomes `answeredAt` (Story 3.1; a missing or invalid Note record is skipped, never failing the answer). Not ok, with nothing written,
 * unless the Round is valid and `active`, `itemId` is its next unanswered Item and an Item of `kind` of
 * `keyConceptId`, an included concept, and `valid` holds. A repeat of the last answered Item (a double
 * press, also on the answer that just completed the Round) writes nothing and resolves to the stored
 * records; an abandoned Round never resolves ok.
 */
function recordAnswer(write: AnswerWrite): Promise<StorageResult<MarkResult>> {
  return withDb(async (db) => {
    const tx = db.transaction(["notes", "conceptProgress", "rounds"], "readwrite");
    const done = tx.done;
    const writes: Promise<unknown>[] = [];
    try {
      const noteStore = tx.objectStore("notes");
      const progressStore = tx.objectStore("conceptProgress");
      const roundStore = tx.objectStore("rounds");
      const parsed = parseRecord("rounds", await roundStore.get(write.roundId));
      if (!parsed.success) throw new Error("round");
      const round = parsed.data;
      const key: [string, string] = [round.noteHash, write.keyConceptId];
      const storedRow = parseRecord("conceptProgress", await progressStore.get(key));

      const owned =
        round.conceptIds.includes(write.keyConceptId) && write.itemId.startsWith(`${write.keyConceptId}${write.kind}`);
      if (!owned || round.status === "abandoned" || (write.valid && !write.valid(round))) throw new Error("answer");
      if (round.answers.at(-1)?.itemId === write.itemId) {
        await done;
        if (!storedRow.success) return FAILED;
        return { ok: true, value: { round, progress: storedRow.data } };
      }
      if (round.status !== "active" || round.itemIds[round.answers.length] !== write.itemId) throw new Error("answer");

      const progress: ConceptProgressRecord = {
        ...(storedRow.success
          ? storedRow.data
          : {
              schemaVersion: RECORD_SCHEMA_VERSION,
              noteHash: round.noteHash,
              keyConceptId: write.keyConceptId,
              lastShownAt: round.startedAt,
              lastUsedQuizQuestionId: null,
            }),
        state: write.state,
      };
      const answers = [...round.answers, write.answer];
      const finished = answers.length === round.itemIds.length;
      const updated: RoundRecord = {
        ...round,
        answers,
        ...(finished ? { status: "complete" as const, completedAt: write.answeredAt } : {}),
      };
      const note = finished ? parseRecord("notes", await noteStore.get(round.noteHash)) : null;
      writes.push(progressStore.put(progress));
      writes.push(roundStore.put(updated));
      if (note?.success) writes.push(noteStore.put({ ...note.data, lastPractisedAt: write.answeredAt }));
      await Promise.all([...writes, done]);
      return { ok: true, value: { round: updated, progress } };
    } catch (error) {
      await abortQuietly(tx, [...writes, done]);
      return failure(error, tx);
    }
  });
}

/**
 * Story 2.2: stores one Flashcard mark (`{itemId, knew, answeredAt}`) with the concept's Mastery State
 * in one transaction (`recordAnswer`). `itemId` must be a Flashcard (`{keyConceptId}.fc{n}`).
 */
export function recordFlashcardMark(mark: FlashcardMark): Promise<StorageResult<MarkResult>> {
  const { roundId, itemId, keyConceptId, knew, state, answeredAt } = mark;
  return recordAnswer({ roundId, itemId, keyConceptId, state, answeredAt, kind: ".fc", answer: { itemId, knew, answeredAt } });
}

/**
 * Story 2.3: stores one Quiz answer (`{itemId, choice, answeredAt}`) with the concept's Mastery State in
 * one transaction (`recordAnswer`), with the same reject, repeat and complete-on-last rules as a mark.
 * `itemId` must be a Quiz Question (`{keyConceptId}.qq{n}`) and `choice` an integer in
 * `0 … optionOrder[itemId].length − 1`.
 */
export function recordQuizAnswer(input: QuizAnswerInput): Promise<StorageResult<MarkResult>> {
  const { roundId, itemId, keyConceptId, choice, state, answeredAt } = input;
  return recordAnswer({
    roundId,
    itemId,
    keyConceptId,
    state,
    answeredAt,
    kind: ".qq",
    answer: { itemId, choice, answeredAt },
    valid: (round) => {
      const order = round.optionOrder[itemId];
      return Number.isInteger(choice) && !!order && choice >= 0 && choice < order.length;
    },
  });
}
