// Story 3.1: the 'Dine notater' mode filter, order and `row.lastPractised` label (spec I/O matrix).
// Times are built from local date parts, so the calendar-day tests hold in any time zone.
import { describe, expect, it } from "vitest";
import { focusTargetAfterRemoval, lastPractisedLabel, notesForMode, sortNotes, sortNotesByImportance } from "./notesList";

const local = (day: number, hour = 12, minute = 0) => new Date(2026, 10, day, hour, minute);
const iso = (day: number, hour = 12, minute = 0) => local(day, hour, minute).toISOString();

const note = (noteHash: string, title: string, lastPractisedAt: string | null) => ({ noteHash, title, lastPractisedAt });

describe("notesForMode", () => {
  const live = note("a".repeat(64), "L", null);
  const demo = note(`demo:${"b".repeat(64)}`, "S", null);

  it("Demo Mode off: only live Note keys", () => {
    expect(notesForMode([live, demo], false)).toEqual([live]);
  });

  it("Demo Mode on: only demo: Note keys", () => {
    expect(notesForMode([live, demo], true)).toEqual([demo]);
  });
});

describe("sortNotes", () => {
  it("newest lastPractisedAt first, never practised last (A yesterday, B today, C never → B, A, C)", () => {
    const a = note("a", "A", iso(28));
    const b = note("b", "B", iso(29));
    const c = note("c", "C", null);
    expect(sortNotes([c, a, b]).map((n) => n.title)).toEqual(["B", "A", "C"]);
  });

  it("ties by title (nb collation: æ, ø, å after z), then by noteHash", () => {
    const at = iso(29);
    const notes = [note("2", "Å", at), note("1", "Zebra", at), note("4", "Ø", at), note("3", "Ø", at)];
    expect(sortNotes(notes).map((n) => n.noteHash)).toEqual(["1", "3", "4", "2"]);
  });

  it("never practised ties by title too", () => {
    expect(sortNotes([note("b", "b", null), note("a", "a", null)]).map((n) => n.title)).toEqual(["a", "b"]);
  });

  it("an unparseable timestamp sorts after every valid one and before never practised", () => {
    const notes = [note("n", "N", null), note("u", "U", "ikke en dato"), note("v", "V", iso(20))];
    expect(sortNotes(notes).map((n) => n.noteHash)).toEqual(["v", "u", "n"]);
  });

  it("does not mutate its input", () => {
    const notes = [note("a", "A", null), note("b", "B", iso(29))];
    sortNotes(notes);
    expect(notes.map((n) => n.title)).toEqual(["A", "B"]);
  });
});

describe("sortNotesByImportance (Story 4.2, spec I/O matrix)", () => {
  const ranked = (noteHash: string, title: string, importanceLevel: number, lastPractisedAt: string | null) => ({
    ...note(noteHash, title, lastPractisedAt),
    importanceLevel,
  });

  it("level first (1 first), then last practised: A(2, today), B(1, 5 days), C(3, never), D(1, today) → D, B, A, C", () => {
    const notes = [ranked("a", "A", 2, iso(29)), ranked("b", "B", 1, iso(24)), ranked("c", "C", 3, null), ranked("d", "D", 1, iso(29))];
    expect(sortNotesByImportance(notes).map((n) => n.title)).toEqual(["D", "B", "A", "C"]);
  });

  it("same level and time: the sortNotes tie-break (title nb, then noteHash)", () => {
    const at = iso(29);
    const notes = [ranked("2", "Å", 1, at), ranked("1", "Zebra", 1, at), ranked("4", "Ø", 1, at), ranked("3", "Ø", 1, at)];
    expect(sortNotesByImportance(notes).map((n) => n.noteHash)).toEqual(["1", "3", "4", "2"]);
  });

  it("all levels equal: the same order as sortNotes; the input is not changed", () => {
    const notes = [ranked("c", "C", 2, null), ranked("a", "A", 2, iso(28)), ranked("b", "B", 2, iso(29))];
    const copy = [...notes];
    expect(sortNotesByImportance(notes)).toEqual(sortNotes(notes));
    expect(notes).toEqual(copy);
  });
});

describe("lastPractisedLabel", () => {
  const now = local(29, 14);

  it("never practised", () => {
    expect(lastPractisedLabel(null, now)).toEqual({ key: "row.lastPractised.never", vars: {} });
  });

  it("earlier today", () => {
    expect(lastPractisedLabel(iso(29, 0, 1), now)).toEqual({ key: "row.lastPractised.today", vars: {} });
  });

  it("yesterday", () => {
    expect(lastPractisedLabel(iso(28, 15), now)).toEqual({ key: "row.lastPractised.yesterday", vars: {} });
  });

  it("n days ago", () => {
    expect(lastPractisedLabel(iso(26, 9), now)).toEqual({ key: "row.lastPractised.days", vars: { n: "3" } });
    expect(lastPractisedLabel(new Date(2026, 9, 30, 12).toISOString(), now)).toEqual({
      key: "row.lastPractised.days",
      vars: { n: "30" },
    });
  });

  it("midnight edge: 23:50 yesterday read at 00:10 is yesterday, not today", () => {
    expect(lastPractisedLabel(iso(28, 23, 50), local(29, 0, 10))).toEqual({ key: "row.lastPractised.yesterday", vars: {} });
  });

  it("a future timestamp reads today", () => {
    expect(lastPractisedLabel(iso(30, 9), now)).toEqual({ key: "row.lastPractised.today", vars: {} });
  });

  it("an unparseable timestamp reads today", () => {
    expect(lastPractisedLabel("ikke en dato", now)).toEqual({ key: "row.lastPractised.today", vars: {} });
  });
});

describe("focusTargetAfterRemoval (Story 4.3)", () => {
  it("the next row; the previous one when the last row goes; null when the list is now empty", () => {
    expect(focusTargetAfterRemoval(["a", "b", "c"], "b")).toBe("c");
    expect(focusTargetAfterRemoval(["a", "b", "c"], "a")).toBe("b");
    expect(focusTargetAfterRemoval(["a", "b", "c"], "c")).toBe("b");
    expect(focusTargetAfterRemoval(["a"], "a")).toBeNull();
  });

  it("an id not in the list: null (focus the h1)", () => {
    expect(focusTargetAfterRemoval(["a", "b"], "x")).toBeNull();
    expect(focusTargetAfterRemoval([], "x")).toBeNull();
  });
});
