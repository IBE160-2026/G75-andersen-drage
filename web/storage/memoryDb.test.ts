// Story 3.7 (FR-21): the in-memory database connection.ts falls back to. Same transaction rules as IndexedDB
// for what the storage modules use: writes apply on commit, abort drops them, put throws synchronously on bad input.
// Epic-3 retro item 20 (F6): overlapping transactions are serialized, as IndexedDB orders them.
import { describe, expect, it } from "vitest";
import { createMemoryDb } from "./memoryDb";

const KEY_PATHS = { notes: "noteHash", progress: ["noteHash", "id"] } as const;
type Name = keyof typeof KEY_PATHS;
const make = () => createMemoryDb<Name>({ notes: KEY_PATHS.notes, progress: [...KEY_PATHS.progress] });

describe("createMemoryDb", () => {
  it("put, get, getAll in key order, delete; values are copies", async () => {
    const db = make();
    const tx = db.transaction(["notes"], "readwrite");
    const store = tx.objectStore("notes");
    const value = { noteHash: "b", title: "B" };
    void store.put(value);
    void store.put({ noteHash: "a", title: "A" });
    value.title = "changed";
    await tx.done;
    expect(await db.get("notes", "b")).toEqual({ noteHash: "b", title: "B" });
    const read = db.transaction("notes", "readonly");
    expect(await read.objectStore("notes").getAll()).toEqual([
      { noteHash: "a", title: "A" },
      { noteHash: "b", title: "B" },
    ]);
    expect(await read.objectStore("notes").getAllKeys()).toEqual(["a", "b"]);
    const del = db.transaction("notes", "readwrite");
    void del.objectStore("notes").delete("a");
    await del.done;
    expect(await db.count("notes")).toBe(1);
  });

  it("compound keys and the noteHash index", async () => {
    const db = make();
    const tx = db.transaction("progress", "readwrite");
    const store = tx.objectStore("progress");
    void store.put({ noteHash: "n1", id: "k2" });
    void store.put({ noteHash: "n1", id: "k1" });
    void store.put({ noteHash: "n2", id: "k1" });
    await tx.done;
    expect(await db.getAllFromIndex("progress", "noteHash", "n1")).toEqual([
      { noteHash: "n1", id: "k1" },
      { noteHash: "n1", id: "k2" },
    ]);
    const read = db.transaction("progress", "readonly");
    expect(await read.objectStore("progress").index("noteHash").getAllKeys("n2")).toEqual([["n2", "k1"]]);
  });

  it("a transaction reads its own writes; they are stored on commit", async () => {
    const db = make();
    const tx = db.transaction("notes", "readwrite");
    void tx.objectStore("notes").put({ noteHash: "a" });
    expect(await tx.objectStore("notes").get("a")).toEqual({ noteHash: "a" });
    await tx.done;
    expect(await db.get("notes", "a")).toEqual({ noteHash: "a" });
  });

  it("abort drops every write and rejects done", async () => {
    const db = make();
    const tx = db.transaction(["notes", "progress"], "readwrite");
    void tx.objectStore("notes").put({ noteHash: "a" });
    void tx.objectStore("progress").put({ noteHash: "a", id: "k" });
    tx.abort();
    await expect(tx.done).rejects.toMatchObject({ name: "AbortError" });
    expect(await db.count("notes")).toBe(0);
    expect(await db.count("progress")).toBe(0);
    expect(() => tx.objectStore("notes").put({ noteHash: "b" })).toThrow();
  });

  it("put throws synchronously: missing key (DataError), uncloneable value (DataCloneError), read-only", () => {
    const db = make();
    const tx = db.transaction("notes", "readwrite");
    expect(() => tx.objectStore("notes").put({ title: "no key" })).toThrow(expect.objectContaining({ name: "DataError" }));
    expect(() => tx.objectStore("notes").put({ noteHash: "a", f: () => 1 })).toThrow(expect.objectContaining({ name: "DataCloneError" }));
    const read = db.transaction("notes", "readonly");
    expect(() => read.objectStore("notes").put({ noteHash: "a" })).toThrow(expect.objectContaining({ name: "ReadOnlyError" }));
    expect(() => read.objectStore("progress")).toThrow(expect.objectContaining({ name: "NotFoundError" }));
  });

  it("after commit the transaction is inactive", async () => {
    const db = make();
    const tx = db.transaction("notes", "readwrite");
    await tx.done;
    expect(() => tx.objectStore("notes").get("a")).toThrow(expect.objectContaining({ name: "TransactionInactiveError" }));
  });

  it("load fills a table; rows without a valid key are skipped", async () => {
    const db = make();
    db.load("notes", [{ noteHash: "a" }, { title: "no key" }]);
    expect(await db.count("notes")).toBe(1);
  });
});

describe("createMemoryDb transaction order (epic-3 retro F6)", () => {
  /** Reads the counter row `c` and puts it back + 1, in one `readwrite` transaction. */
  const increment = (db: ReturnType<typeof make>) => {
    const tx = db.transaction("notes", "readwrite");
    const store = tx.objectStore("notes");
    void store.get("c").then((row) => store.put({ noteHash: "c", n: (row as { n: number }).n + 1 }));
    return tx.done;
  };

  it("overlapping readwrite: the second sees the first's commit, so no update is lost", async () => {
    const db = make();
    db.load("notes", [{ noteHash: "c", n: 0 }]);
    await Promise.all([increment(db), increment(db)]);
    expect(await db.get("notes", "c")).toEqual({ noteHash: "c", n: 2 });
  });

  it("disjoint scopes: neither waits for the other", async () => {
    const db = make();
    const notes = db.transaction("notes", "readwrite");
    void notes.objectStore("notes").put({ noteHash: "a" });
    let notesDone = false;
    void notes.done.then(() => {
      notesDone = true;
    });
    const progress = db.transaction("progress", "readwrite");
    expect(await progress.objectStore("progress").getAll()).toEqual([]);
    // The read resolved within the same task, before `notes` could auto-commit.
    expect(notesDone).toBe(false);
    await Promise.all([notes.done, progress.done]);
  });

  it("read after write: a readonly transaction created while a readwrite is pending reads the commit", async () => {
    const db = make();
    const write = db.transaction("notes", "readwrite");
    void write.objectStore("notes").put({ noteHash: "a", title: "A" });
    const read = db.transaction(["notes", "progress"], "readonly");
    expect(await read.objectStore("notes").get("a")).toEqual({ noteHash: "a", title: "A" });
    await write.done;
  });

  it("earlier transaction aborts: the queued one runs on the unchanged data and commits", async () => {
    const db = make();
    db.load("notes", [{ noteHash: "c", n: 5 }]);
    const first = db.transaction("notes", "readwrite");
    void first.objectStore("notes").put({ noteHash: "c", n: 99 });
    const second = increment(db);
    first.abort();
    await expect(first.done).rejects.toMatchObject({ name: "AbortError" });
    await second;
    expect(await db.get("notes", "c")).toEqual({ noteHash: "c", n: 6 });
  });

  it("queued transaction idle: it does not commit before its turn, then commits empty", async () => {
    const db = make();
    const order: string[] = [];
    const first = db.transaction("notes", "readwrite");
    const store = first.objectStore("notes");
    void first.done.then(() => order.push("first"));
    const second = db.transaction("notes", "readwrite");
    void second.done.then(() => order.push("second"));
    // The first stays busy with chained requests; without the queue the idle second would auto-commit first.
    for (let i = 0; i < 3; i++) {
      await store.get("x");
      await new Promise<void>((resolve) => queueMicrotask(resolve));
    }
    void store.put({ noteHash: "a" });
    await Promise.all([first.done, second.done]);
    expect(order).toEqual(["first", "second"]);
    expect(await db.count("notes")).toBe(1);
  });
});
