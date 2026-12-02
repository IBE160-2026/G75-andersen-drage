// @vitest-environment happy-dom
// Story 4.1 (NFR-6, WCAG 2.1.4): keyboard shortcuts on the Round screen. With features.shortcuts on and
// 'Hurtigtaster' not off, Space reveals the card (focus to the answer), 1 / 2 mark it, 1–4 pick options A–D
// in display order; only with focus on the Item h2 or inside the region, never on a control, with a dialog or
// menu open, with a modifier or on key repeat. A handled key is prevented; an unhandled one is not. Hints are
// aria-hidden, buttons carry aria-keyshortcuts; neither exists while shortcuts are inactive.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureName } from "../../features";
import { t } from "../../i18n/messages";
import type { ConceptProgressRecord, NoteRecord, RoundRecord, StudySetRecord } from "../../storage/db";
import type { Settings } from "../../storage/settings";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

const recordFlashcardMark = vi.fn();
const recordQuizAnswer = vi.fn();
vi.mock("../../storage/db", () => ({
  recordFlashcardMark: (mark: unknown) => recordFlashcardMark(mark),
  recordQuizAnswer: (input: unknown) => recordQuizAnswer(input),
  readRoundStatus: vi.fn(async () => ({ ok: false, code: "err.generation" })),
}));

const appSettings: { waitForStatus: () => Promise<null>; settings: Settings } = {
  waitForStatus: async () => null,
  settings: { schemaVersion: 1 },
};
vi.mock("../AppSettings/AppSettings", () => ({ useAppSettings: () => appSettings }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { RoundScreen } = await import("./Round");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const T = "2026-11-25T10:00:00.000Z";
const ref = { passageId: "p1", quote: "Sitatet." };
const NOTE: NoteRecord = {
  schemaVersion: 1,
  noteHash: "h",
  title: "Notat",
  sourceType: "md",
  wordCount: 3,
  passages: [{ id: "p1", text: "Sitatet." }],
  normalizationVersion: 1,
  currentCacheKey: "h:2:m",
  archived: false,
  importanceLevel: 2,
  lastPractisedAt: null,
};
const SET: StudySetRecord = {
  schemaVersion: 1,
  noteHash: "h",
  cacheKey: "h:2:m",
  model: "m",
  promptVersion: "2",
  language: "nb",
  summaryPoints: [],
  concepts: [
    {
      id: "k-a",
      name: "Begrep A",
      centralityRank: 1,
      covered: true,
      flashcards: [{ id: "k-a.fc1", front: "Forside 1", back: "Svar 1", ...ref }],
      quizQuestions: [{ id: "k-a.qq1", question: "Spørsmål A?", options: ["null", "en", "to", "tre"], correctIndex: 0, ...ref }],
    },
  ],
};
// Display order for k-a.qq1: A = "to" (2), B = "null" (0), C = "tre" (3), D = "en" (1).
const ROUND: RoundRecord = {
  schemaVersion: 1,
  roundId: "r-1",
  noteHash: "h",
  cacheKey: "h:2:m",
  number: 1,
  review: false,
  conceptIds: ["k-a"],
  itemIds: ["k-a.fc1", "k-a.qq1"],
  optionOrder: { "k-a.qq1": [2, 0, 3, 1] },
  answers: [],
  status: "active",
  startedAt: T,
  completedAt: null,
};
const ROW: ConceptProgressRecord = { schemaVersion: 1, noteHash: "h", keyConceptId: "k-a", state: "new", lastShownAt: T, lastUsedQuizQuestionId: null };
const MARKED: RoundRecord = { ...ROUND, answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }] };
const ANSWERED: RoundRecord = { ...MARKED, answers: [...MARKED.answers, { itemId: "k-a.qq1", choice: 2, answeredAt: T }], status: "complete" };

let container: HTMLDivElement;
let root: Root;

function render(round: RoundRecord = ROUND) {
  act(() => root.render(<RoundScreen note={NOTE} studySet={SET} round={round} progress={[ROW]} wide />));
}

beforeEach(() => {
  Object.assign(flags, shipped, { shortcuts: true });
  appSettings.settings = { schemaVersion: 1 };
  recordFlashcardMark.mockReset();
  recordQuizAnswer.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.querySelectorAll("[data-test-overlay]").forEach((e) => e.remove());
});

const h2 = () => document.getElementById("round-item-heading")!;
const region = () => container.querySelector("section")!;
/** A button by its accessible name: the aria-hidden hint is not part of it. */
const button = (name: string) =>
  [...container.querySelectorAll("button")].find(
    (b) => [...b.childNodes].filter((n) => !(n instanceof Element && n.getAttribute("aria-hidden") === "true")).map((n) => n.textContent).join("").trim() === name,
  ) as HTMLButtonElement;
const options = () => [...container.querySelectorAll<HTMLButtonElement>("ul button")];

/** Dispatches keydown on `target` (focused first) and returns whether the page prevented it. */
async function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}) {
  target.focus();
  let prevented = false;
  await act(async () => {
    prevented = !target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  });
  return prevented;
}

const revealed = () => container.textContent?.includes("Svar 1") ?? false;

describe("Flashcard shortcuts", () => {
  it("Reveal: Space on the h2 reveals the card, focuses the answer and is prevented (no scroll)", async () => {
    render();
    expect(await press(h2(), " ")).toBe(true);
    expect(revealed()).toBe(true);
    expect(document.activeElement?.textContent).toBe("Svar 1");
  });

  it("Mark: 2 on the revealed answer marks 'Kunne det'; focus moves to the next Item's h2", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: true, value: { round: MARKED, progress: { ...ROW, state: "known" } } });
    render();
    await press(h2(), " ");
    expect(await press(document.activeElement as HTMLElement, "2")).toBe(true);
    expect(recordFlashcardMark).toHaveBeenCalledWith(expect.objectContaining({ itemId: "k-a.fc1", knew: true }));
    expect(document.activeElement).toBe(h2());
    expect(h2().textContent).toBe("Spørsmål 1 av 1");
  });

  it("Mark: 1 marks 'Kunne det ikke'", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: true, value: { round: MARKED, progress: { ...ROW, state: "shaky" } } });
    render();
    await press(h2(), " ");
    await press(h2(), "1");
    expect(recordFlashcardMark).toHaveBeenCalledWith(expect.objectContaining({ knew: false }));
  });

  it("Too early / late: 1 / 2 on the front and Space on the back do nothing and are not prevented", async () => {
    render();
    expect(await press(h2(), "1")).toBe(false);
    expect(await press(h2(), "2")).toBe(false);
    expect(recordFlashcardMark).not.toHaveBeenCalled();
    await press(h2(), " ");
    expect(await press(h2(), " ")).toBe(false);
  });

  it("Pending: a second 2 while the mark saves is ignored like the button", async () => {
    recordFlashcardMark.mockReturnValue(new Promise(() => {}));
    render();
    await press(h2(), " ");
    await press(h2(), "2");
    await press(h2(), "2");
    expect(recordFlashcardMark).toHaveBeenCalledTimes(1);
  });

  it("a click target inside the region (the card text, the section itself) is in scope", async () => {
    render();
    expect(region().getAttribute("tabindex")).toBe("-1");
    expect(await press(region(), " ")).toBe(true);
    expect(revealed()).toBe(true);
  });
});

describe("Quiz shortcuts", () => {
  it("1–4 pick options A–D in display order; afterwards 1–4 do nothing", async () => {
    recordQuizAnswer.mockResolvedValue({ ok: true, value: { round: ANSWERED, progress: ROW } });
    render(MARKED);
    expect(await press(h2(), "3")).toBe(true);
    expect(recordQuizAnswer).toHaveBeenCalledWith(expect.objectContaining({ itemId: "k-a.qq1", choice: 3 }));
    expect(await press(h2(), "1")).toBe(false);
    expect(recordQuizAnswer).toHaveBeenCalledTimes(1);
  });

  it("1 picks A (original index 2); Space and 5 do nothing", async () => {
    recordQuizAnswer.mockResolvedValue({ ok: true, value: { round: ANSWERED, progress: ROW } });
    render(MARKED);
    expect(await press(h2(), " ")).toBe(false);
    expect(await press(h2(), "5")).toBe(false);
    await press(h2(), "1");
    expect(recordQuizAnswer).toHaveBeenCalledWith(expect.objectContaining({ choice: 2 }));
  });
});

describe("scope", () => {
  it("On a control: Space on 'Snu kortet', 'Kilde: P1' or 1 on an option keep the native behaviour", async () => {
    render();
    expect(await press(button(t("card.reveal")), " ")).toBe(false);
    const source = [...container.querySelectorAll<HTMLButtonElement>("section button")].find((b) => b.textContent === "Kilde: P1");
    expect(source).toBeDefined();
    expect(await press(source!, " ")).toBe(false);
    expect(revealed()).toBe(false);
    act(() => root.unmount());
    root = createRoot(container);
    render(MARKED);
    expect(await press(options()[0], "1")).toBe(false);
    expect(recordQuizAnswer).not.toHaveBeenCalled();
  });

  it("an input or contenteditable inside the region keeps its keys", async () => {
    render();
    const input = document.createElement("input");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    editable.tabIndex = 0;
    region().append(input, editable);
    expect(await press(input, " ")).toBe(false);
    expect(await press(editable, " ")).toBe(false);
    expect(revealed()).toBe(false);
  });

  it("Round start: Space on the h1 (focused as mounted) reveals the first card and focuses the answer", async () => {
    render();
    const h1 = container.querySelector("h1")!;
    expect(document.activeElement).toBe(h1);
    expect(await press(h1, " ")).toBe(true);
    expect(revealed()).toBe(true);
    expect(document.activeElement?.textContent).toBe("Svar 1");
  });

  it("focus outside the headings and the region (body) does nothing", async () => {
    render();
    expect(await press(document.body, " ")).toBe(false);
    expect(revealed()).toBe(false);
  });

  it.each(["dialog", "alertdialog", "menu"])("an open [role=%s] suppresses every shortcut", async (role) => {
    render();
    const overlay = document.createElement("div");
    overlay.setAttribute("role", role);
    overlay.dataset.testOverlay = "";
    document.body.append(overlay);
    expect(await press(h2(), " ")).toBe(false);
    expect(revealed()).toBe(false);
  });

  it.each([{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { repeat: true }])("%o does nothing", async (init) => {
    render();
    expect(await press(h2(), " ", init)).toBe(false);
    expect(revealed()).toBe(false);
  });
});

describe("hints and aria-keyshortcuts", () => {
  const hints = () => [...container.querySelectorAll("button > span[aria-hidden='true']")].filter((s) => !/[✓✗]/.test(s.textContent ?? ""));

  it("active: 'Snu kortet' shows 'Mellomrom' (aria-hidden) and has aria-keyshortcuts Space", async () => {
    render();
    const reveal = button(t("card.reveal"));
    expect(reveal.getAttribute("aria-keyshortcuts")).toBe("Space");
    expect(reveal.querySelector("span[aria-hidden='true']")?.textContent).toBe(t("kbd.space"));
    await press(h2(), " ");
    expect(button(t("card.unknown")).getAttribute("aria-keyshortcuts")).toBe("1");
    expect(button(t("card.known")).getAttribute("aria-keyshortcuts")).toBe("2");
    expect(hints().map((h) => h.textContent)).toEqual(["1", "2"]);
  });

  it("active: unanswered options show 1–4 with aria-keyshortcuts; answered options show none", async () => {
    render(MARKED);
    expect(options().map((o) => o.getAttribute("aria-keyshortcuts"))).toEqual(["1", "2", "3", "4"]);
    expect(hints().map((h) => h.textContent)).toEqual(["1", "2", "3", "4"]);
    act(() => root.unmount());
    root = createRoot(container);
    render(ANSWERED);
    expect(options().every((o) => !o.hasAttribute("aria-keyshortcuts"))).toBe(true);
    expect(hints()).toEqual([]);
  });

  it("'Hurtigtaster' off: no key fires, no hint, no aria-keyshortcuts, no region marker", async () => {
    appSettings.settings = { schemaVersion: 1, shortcuts: false };
    render();
    expect(await press(h2(), " ")).toBe(false);
    expect(revealed()).toBe(false);
    expect(container.querySelector("[aria-keyshortcuts]")).toBeNull();
    expect(hints()).toEqual([]);
    expect(region().hasAttribute("tabindex")).toBe(false);
    expect(region().hasAttribute("data-shortcut-region")).toBe(false);
  });

  it("features.shortcuts off: the same, also with the setting on", async () => {
    flags.shortcuts = false;
    appSettings.settings = { schemaVersion: 1, shortcuts: true };
    render(MARKED);
    expect(await press(h2(), "1")).toBe(false);
    expect(recordQuizAnswer).not.toHaveBeenCalled();
    expect(container.querySelector("[aria-keyshortcuts]")).toBeNull();
    expect(hints()).toEqual([]);
  });
});
