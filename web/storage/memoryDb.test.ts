// Story 3.7 (FR-21): the in-memory database db.ts falls back to. Same transaction rules as IndexedDB for
// what db.ts uses: writes apply on commit, abort drops them, put throws synchronously on bad input.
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

  it("a transaction reads its own writes; others see them only after commit", async () => {
    const db = make();
    const tx = db.transaction("notes", "readwrite");
    void tx.objectStore("notes").put({ noteHash: "a" });
    expect(await tx.objectStore("notes").get("a")).toEqual({ noteHash: "a" });
    expect(await db.get("notes", "a")).toBeUndefined();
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
