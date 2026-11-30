// Story 3.7 (AD-10): the migration runner. The shipped registry is empty (v1 is the only version), so the
// steps are injected here.
import { describe, expect, it } from "vitest";
import { MIGRATIONS, migrateRecord, type MigrationRegistry } from "./migrate";

const REGISTRY: MigrationRegistry = {
  notes: {
    0: ({ name, ...rest }) => ({ ...rest, title: name }),
  },
};

describe("migrateRecord", () => {
  it("the shipped registry has no steps: v1 is the only version", () => {
    expect(MIGRATIONS).toEqual({});
  });

  it("a record at the current version passes through unchanged (same object)", () => {
    const row = { schemaVersion: 1, title: "A" };
    expect(migrateRecord("notes", row, 1, REGISTRY)).toBe(row);
  });

  it("v0 → v1: the step runs and schemaVersion is set", () => {
    expect(migrateRecord("notes", { schemaVersion: 0, name: "A", extra: 1 }, 1, REGISTRY)).toEqual({
      schemaVersion: 1,
      title: "A",
      extra: 1,
    });
  });

  it("chains steps: v0 → v2", () => {
    const registry: MigrationRegistry = { rounds: { 0: (r) => ({ ...r, a: 1 }), 1: (r) => ({ ...r, b: 2 }) } };
    expect(migrateRecord("rounds", { schemaVersion: 0 }, 2, registry)).toEqual({ schemaVersion: 2, a: 1, b: 2 });
  });

  it("cannot migrate → unchanged: newer, missing, non-integer version, no step for the store, a gap, a throwing step, not an object", () => {
    const cases: unknown[] = [
      { schemaVersion: 99 },
      { title: "no version" },
      { schemaVersion: 0.5 },
      { schemaVersion: "0" },
      null,
      "x",
      [1],
    ];
    for (const row of cases) expect(migrateRecord("notes", row, 1, REGISTRY)).toBe(row);
    const otherStore = { schemaVersion: 0 };
    expect(migrateRecord("studySets", otherStore, 1, REGISTRY)).toBe(otherStore);
    const gap = { schemaVersion: 0 };
    expect(migrateRecord("notes", gap, 2, REGISTRY)).toBe(gap);
    const throwing = { schemaVersion: 0 };
    expect(
      migrateRecord("notes", throwing, 1, {
        notes: {
          0: () => {
            throw new Error("bad");
          },
        },
      }),
    ).toBe(throwing);
  });
});
