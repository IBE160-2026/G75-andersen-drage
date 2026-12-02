// Story 4.1: the key → action map, one case per row of the spec's I/O matrix that the pure function owns.
import { describe, expect, it } from "vitest";
import { shortcutAction, type ShortcutItem } from "./shortcuts";

const front: ShortcutItem = { kind: "card", revealed: false };
const back: ShortcutItem = { kind: "card", revealed: true };
const quiz: ShortcutItem = { kind: "quiz", answered: false, optionCount: 4 };
const answered: ShortcutItem = { kind: "quiz", answered: true, optionCount: 4 };

describe("shortcutAction", () => {
  it("Reveal: Space on a card front", () => {
    expect(shortcutAction(" ", front)).toEqual({ type: "reveal" });
  });

  it("Mark: 1 = 'Kunne det ikke', 2 = 'Kunne det' on a revealed card", () => {
    expect(shortcutAction("1", back)).toEqual({ type: "mark", knew: false });
    expect(shortcutAction("2", back)).toEqual({ type: "mark", knew: true });
  });

  it("Too early / late: 1 and 2 on the front, Space on the back do nothing", () => {
    expect(shortcutAction("1", front)).toBeNull();
    expect(shortcutAction("2", front)).toBeNull();
    expect(shortcutAction(" ", back)).toBeNull();
  });

  it("Quiz: 1–4 pick options A–D in display order", () => {
    expect(["1", "2", "3", "4"].map((k) => shortcutAction(k, quiz))).toEqual([0, 1, 2, 3].map((i) => ({ type: "answer", displayIndex: i })));
  });

  it("Quiz: a key beyond the option count does nothing", () => {
    expect(shortcutAction("4", { kind: "quiz", answered: false, optionCount: 3 })).toBeNull();
  });

  it("Answered quiz: 1–4 do nothing", () => {
    for (const k of ["1", "2", "3", "4"]) expect(shortcutAction(k, answered)).toBeNull();
  });

  it("other keys do nothing on any Item", () => {
    for (const item of [front, back, quiz]) {
      for (const k of ["Enter", "0", "5", "a", "Spacebar", "3"]) {
        if (item.kind === "quiz" && k === "3") continue;
        expect(shortcutAction(k, item), `${k} on ${JSON.stringify(item)}`).toBeNull();
      }
    }
    expect(shortcutAction(" ", quiz)).toBeNull();
    expect(shortcutAction("3", back)).toBeNull();
  });
});
