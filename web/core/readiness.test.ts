// Story 3.2: the Readiness Score (spec I/O matrix): known ÷ eligible, halves up, null with zero eligible,
// and the not-covered count for the gap note.
import { describe, expect, it } from "vitest";
import { readiness } from "./readiness";

const covered = (n: number, prefix = "k") => Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i}`, covered: true }));
const notCovered = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `x-${i}`, covered: false }));
const known = (ids: string[]) => ids.map((keyConceptId) => ({ keyConceptId, state: "known" as const }));

describe("readiness", () => {
  it("5 of 8 known: 63 %, no gap", () => {
    const concepts = covered(8);
    expect(readiness(concepts, known(concepts.slice(0, 5).map((c) => c.id)))).toEqual({ percent: 63, notCovered: 0 });
  });

  it("halves round up in integer math: 1/8 → 13, 2/3 → 67, 1/3 → 33, 3/8 → 38", () => {
    const of = (k: number, n: number) => readiness(covered(n), known(covered(k).map((c) => c.id))).percent;
    expect(of(1, 8)).toBe(13);
    expect(of(2, 3)).toBe(67);
    expect(of(1, 3)).toBe(33);
    expect(of(3, 8)).toBe(38);
    expect(of(1, 2)).toBe(50);
    expect(of(8, 8)).toBe(100);
  });

  it("gap: 7 covered (0 known) + 2 not covered → 0 % and 2", () => {
    expect(readiness([...covered(7), ...notCovered(2)], [])).toEqual({ percent: 0, notCovered: 2 });
  });

  it("one gap: 1 not covered", () => {
    expect(readiness([...covered(3), ...notCovered(1)], [])).toEqual({ percent: 0, notCovered: 1 });
  });

  it("before the first Round (no rows): 0 %", () => {
    expect(readiness(covered(4), [])).toEqual({ percent: 0, notCovered: 0 });
  });

  it("zero eligible: percent null, the not-covered count still returned", () => {
    expect(readiness(notCovered(3), [])).toEqual({ percent: null, notCovered: 3 });
    expect(readiness([], [])).toEqual({ percent: null, notCovered: 0 });
  });

  it("stale rows (a pruned concept) and rows for not-covered concepts are ignored", () => {
    const concepts = [...covered(2), ...notCovered(1)];
    expect(readiness(concepts, known(["gone", "x-0", "k-0"]))).toEqual({ percent: 50, notCovered: 1 });
  });

  it("shaky and new are not known", () => {
    const rows = [
      { keyConceptId: "k-0", state: "shaky" as const },
      { keyConceptId: "k-1", state: "new" as const },
      { keyConceptId: "k-2", state: "known" as const },
    ];
    expect(readiness(covered(4), rows)).toEqual({ percent: 25, notCovered: 0 });
  });
});
