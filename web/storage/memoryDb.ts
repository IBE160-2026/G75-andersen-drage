// In-memory stand-in for the IndexedDB database (Story 3.7, FR-21): used for the rest of the page's life
// when IndexedDB is unavailable or full. It implements only the part of idb's `IDBPDatabase` that the storage
// modules (db.ts, reset.ts, connection.ts) use, with the same transaction rules they rely on: a transaction's writes are applied together
// when it commits (after a task with no new request, like IndexedDB's auto-commit) and dropped on abort;
// overlapping transactions run in creation order, as in IndexedDB: a transaction waits for every earlier
// unfinished one whose scope shares a store with its own, when either is `readwrite` (epic-3 retro F6);
// `put` throws synchronously on a missing key or a value that cannot be cloned; values are copied in and out.

type Key = string | number | Key[];
type KeyPath = string | string[];
type Op = { kind: "put"; key: Key; value: unknown } | { kind: "delete"; key: Key };

const INDEX_PATH = "noteHash";

function domError(name: string): DOMException {
  return new DOMException(name, name);
}

function isKey(value: unknown): value is Key {
  if (typeof value === "string") return true;
  if (typeof value === "number") return !Number.isNaN(value);
  return Array.isArray(value) && value.length > 0 && value.every(isKey);
}

/** IndexedDB key order: numbers before strings before arrays; arrays element by element. */
function compareKeys(a: Key, b: Key): number {
  const rank = (k: Key) => (typeof k === "number" ? 0 : typeof k === "string" ? 1 : 2);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const c = compareKeys(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

const encode = (key: Key) => JSON.stringify(key);

function keyOf(value: unknown, keyPath: KeyPath): Key | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const key = Array.isArray(keyPath) ? keyPath.map((p) => record[p]) : record[keyPath];
  return isKey(key) ? key : undefined;
}

type Row = { key: Key; value: unknown };
type Table = Map<string, Row>;

export type MemoryDb<S extends string = string> = ReturnType<typeof createMemoryDb<S>>;

/** A database with one table per store name, each with a `noteHash` index (AD-21). */
export function createMemoryDb<S extends string>(keyPaths: Record<S, KeyPath>) {
  const tables = new Map<S, Table>();
  for (const name of Object.keys(keyPaths) as S[]) tables.set(name, new Map());

  function table(name: S): Table {
    const t = tables.get(name);
    if (!t) throw domError("NotFoundError");
    return t;
  }

  /** Unfinished transactions in creation order; an entry leaves on commit or abort. */
  const live: { scope: Set<S>; mode: "readonly" | "readwrite"; done: Promise<void> }[] = [];

  function transaction(storeNames: S | S[], mode: "readonly" | "readwrite" = "readonly") {
    const scope = new Set<S>(Array.isArray(storeNames) ? storeNames : [storeNames]);
    for (const name of scope) table(name);
    const ops = new Map<S, Op[]>();
    let finished = false;
    let seq = 0;
    let resolveDone!: () => void;
    let rejectDone!: (e: unknown) => void;
    const done = new Promise<void>((resolve, reject) => {
      resolveDone = resolve;
      rejectDone = reject;
    });
    done.catch(() => {});

    // Queue behind every earlier unfinished transaction that overlaps this one (IndexedDB's ordering).
    const blockers = live.filter(
      (other) => (other.mode === "readwrite" || mode === "readwrite") && [...other.scope].some((name) => scope.has(name)),
    );
    const entry = { scope, mode, done };
    live.push(entry);
    const leave = () => {
      const i = live.indexOf(entry);
      if (i >= 0) live.splice(i, 1);
    };
    let started = blockers.length === 0;

    const commit = () => {
      finished = true;
      leave();
      for (const [name, list] of ops) {
        const t = table(name);
        for (const op of list) {
          if (op.kind === "put") t.set(encode(op.key), { key: op.key, value: op.value });
          else t.delete(encode(op.key));
        }
      }
      resolveDone();
    };
    // Auto-commit: once a whole task passes without a new request, counted from when its turn comes.
    const touch = () => {
      if (!started) return;
      const mine = ++seq;
      setTimeout(() => {
        if (!finished && mine === seq) commit();
      }, 0);
    };
    /** Settles when every blocker has committed or aborted; requests run only after it. */
    const ready: Promise<void> = started
      ? Promise.resolve()
      : Promise.allSettled(blockers.map((b) => b.done)).then(() => {
          started = true;
          touch();
        });
    touch();

    /** The store as this transaction sees it: committed rows with its own writes on top, in key order. */
    function view(name: S): Row[] {
      const merged = new Map(table(name));
      for (const op of ops.get(name) ?? []) {
        if (op.kind === "put") merged.set(encode(op.key), { key: op.key, value: op.value });
        else merged.delete(encode(op.key));
      }
      return [...merged.values()].sort((a, b) => compareKeys(a.key, b.key));
    }

    function request<T>(name: S, read: () => T): Promise<T> {
      if (finished) throw domError("TransactionInactiveError");
      if (!scope.has(name)) throw domError("NotFoundError");
      touch();
      return ready.then(read);
    }

    function write(name: S, op: Op): void {
      if (finished) throw domError("TransactionInactiveError");
      if (mode !== "readwrite") throw domError("ReadOnlyError");
      const list = ops.get(name) ?? [];
      list.push(op);
      ops.set(name, list);
    }

    function objectStore(name: S) {
      if (!scope.has(name)) throw domError("NotFoundError");
      const keyPath = keyPaths[name];
      const byIndex = (indexKey: unknown) =>
        view(name).filter((row) => keyOf(row.value, INDEX_PATH) !== undefined && encode(keyOf(row.value, INDEX_PATH)!) === encode(indexKey as Key));
      return {
        name,
        get: (key: Key) =>
          request(name, () => {
            const row = view(name).find((r) => encode(r.key) === encode(key));
            return row ? structuredClone(row.value) : undefined;
          }),
        getAll: () => request(name, () => view(name).map((r) => structuredClone(r.value))),
        getAllKeys: () => request(name, () => view(name).map((r) => structuredClone(r.key))),
        put: (value: unknown) => {
          const copy = structuredClone(value);
          const key = keyOf(copy, keyPath);
          if (key === undefined) throw domError("DataError");
          write(name, { kind: "put", key, value: copy });
          return request(name, () => structuredClone(key));
        },
        delete: (key: Key) => {
          if (!isKey(key)) throw domError("DataError");
          write(name, { kind: "delete", key });
          return request(name, () => undefined);
        },
        count: () => request(name, () => view(name).length),
        index: (indexName: string) => {
          if (indexName !== INDEX_PATH) throw domError("NotFoundError");
          return {
            getAll: (key: unknown) => request(name, () => byIndex(key).map((r) => structuredClone(r.value))),
            getAllKeys: (key: unknown) => request(name, () => byIndex(key).map((r) => structuredClone(r.key))),
          };
        },
      };
    }

    return {
      mode,
      done,
      get error(): DOMException | null {
        return null;
      },
      objectStore,
      abort() {
        if (finished) throw domError("InvalidStateError");
        finished = true;
        leave();
        ops.clear();
        rejectDone(domError("AbortError"));
      },
    };
  }

  return {
    transaction,
    get: (name: S, key: Key) => {
      const tx = transaction(name, "readonly");
      return tx.objectStore(name).get(key);
    },
    getAllFromIndex: (name: S, index: string, key: unknown) => {
      const tx = transaction(name, "readonly");
      return tx.objectStore(name).index(index).getAll(key);
    },
    count: (name: S) => transaction(name, "readonly").objectStore(name).count(),
    /** Fills a table directly (the copy from IndexedDB on a quota switch); rows without a valid key are skipped. */
    load(name: S, values: unknown[]) {
      const t = table(name);
      for (const value of values) {
        const key = keyOf(value, keyPaths[name]);
        if (key !== undefined) t.set(encode(key), { key, value: structuredClone(value) });
      }
    },
    close() {},
  };
}
