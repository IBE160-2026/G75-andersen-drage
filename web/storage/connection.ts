// The storage connection (Story 3.7, FR-21; split out by epic-3 retro item 20): opens IndexedDB and owns
// the switch to the in-memory fallback for the rest of the page's life. Every record operation runs
// through `withDb`. db.ts re-exports the public names.
//
// Known limits (epic-3 retro F6, fallback only, accepted as low; F6's transaction-order gap is fixed in
// memoryDb.ts, which now queues overlapping transactions):
// - A write still in flight on IndexedDB while the quota switch copies the stores may be missing from the
//   copy; the copy is one `readonly` transaction and does not wait for other connections.
// - A rejected `openDb` switches to memory at once and is never retried, even if the failure was transient.
import { openDB, type IDBPDatabase } from "idb";
import { createMemoryDb } from "./memoryDb";
import { DB_NAME, DB_VERSION, failure, KEY_PATHS, QUOTA, STORES, type StorageResult, type StoreName, type TorsaDb } from "./records";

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

export type Db = IDBPDatabase<TorsaDb>;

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
export async function withDb<T>(run: (db: Db) => Promise<StorageResult<T>>): Promise<StorageResult<T>> {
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
