// @vitest-environment happy-dom
// Story 2.4: Notatoversikt's Mastery chips from conceptProgress: the stored state for covered concepts,
// 'ny' without a row (or when the read failed, which the page passes as no rows), and the not-covered
// text unchanged. D-25: the start block comes before the summary. Storage and the router are stubbed.
// Story 3.5: the interrupted Round banner replaces the start block under the score; a stale Round shows none.
// Epic-3 retro item 19: 'Fortsett' re-reads the Round; one ended in another tab reloads in place instead.
// Story 4.6: 'Eksamen om en time' beside 'Start runde' only with features.panicMode, no banner and a covered
// concept. The flags are a mutable copy of the real ones, so every other test runs with the shipped value.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../../i18n/messages";
import type { ConceptProgressRecord, NoteRecord, RoundRecord, StudySetRecord } from "../../storage/db";
import type { FeatureName } from "../../features";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const readNote = vi.fn();
const readConceptProgress = vi.fn();
const startRound = vi.fn();
const readRound = vi.fn();
const onReload = vi.fn();
vi.mock("../../storage/db", () => ({ readNote, readStudySet: vi.fn(), readConceptProgress, startRound, readRound }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { NoteOverview } = await import("./NoteOverview");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ref = { passageId: "p1", quote: "Sitatet." };
const NOTE: NoteRecord = {
  schemaVersion: 1,
  noteHash: "h",
  title: "Notat",
  sourceType: "md",
  wordCount: 1,
  passages: [{ id: "p1", text: "Sitatet." }],
  normalizationVersion: 1,
  currentCacheKey: "h:2:m",
  archived: false,
  importanceLevel: 2,
  lastPractisedAt: null,
};
const concept = (id: string, rank: number, covered = true) => ({
  id,
  name: `Begrep ${id}`,
  centralityRank: rank,
  covered,
  flashcards: covered ? [{ id: `${id}.fc1`, front: "F", back: "B", ...ref }] : [],
  quizQuestions: [],
});
const SET: StudySetRecord = {
  schemaVersion: 1,
  noteHash: "h",
  cacheKey: "h:2:m",
  model: "m",
  promptVersion: "2",
  language: "nb",
  summaryPoints: [],
  concepts: [concept("k-a", 1), concept("k-b", 2), concept("k-c", 3), concept("k-d", 4), concept("k-x", 5, false)],
};
const row = (keyConceptId: string, state: ConceptProgressRecord["state"]): ConceptProgressRecord => ({
  schemaVersion: 1,
  noteHash: "h",
  keyConceptId,
  state,
  lastShownAt: null,
  lastUsedQuizQuestionId: null,
});

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  Object.assign(flags, shipped);
});

function render(progress: ConceptProgressRecord[], studySet: StudySetRecord = SET, interrupted: RoundRecord | null = null) {
  act(() =>
    root.render(
      <NoteOverview
        note={NOTE}
        studySet={studySet}
        progress={progress}
        wide
        onRetry={() => {}}
        onReload={onReload}
        interrupted={interrupted}
      />,
    ),
  );
}

/** Each concept's name and what follows it: the chip text, or the not-covered text. */
const chips = () =>
  [...container.querySelectorAll("li")]
    .filter((li) => li.textContent?.startsWith("Begrep"))
    .map((li) => [li.firstElementChild?.textContent, li.lastElementChild?.textContent]);

describe("NoteOverview chips (Story 2.4)", () => {
  it("show the stored state for covered concepts, 'ny' without a row, not covered unchanged", () => {
    render([row("k-a", "known"), row("k-b", "shaky"), row("k-c", "new"), row("k-x", "known")]);
    expect(chips()).toEqual([
      ["Begrep k-a", t("mastery.known")],
      ["Begrep k-b", t("mastery.shaky")],
      ["Begrep k-c", t("mastery.new")],
      ["Begrep k-d", t("mastery.new")],
      ["Begrep k-x", t("overview.notCovered")],
    ]);
  });

  it("no rows (a failed read): every covered chip is 'ny', never an error", () => {
    render([]);
    expect(chips().slice(0, 4).every(([, chip]) => chip === t("mastery.new"))).toBe(true);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});

/** True when `a` comes before `b` in document order. */
const precedes = (a: Element | null, b: Element | null) =>
  !!a && !!b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("NoteOverview start block (D-25)", () => {
  it("'Start runde' and its hint lead the study panel, before the 'Sammendrag' heading", () => {
    render([]);
    const start = [...container.querySelectorAll("button")].find((b) => b.textContent === t("overview.start"));
    const hint = container.querySelector("#start-hint");
    const summary = container.querySelector("#overview-summary");
    const block = start?.closest("div");
    // Story 3.2: only the Readiness Score headline comes before it.
    expect(block?.previousElementSibling?.textContent?.startsWith("Klar for eksamen")).toBe(true);
    expect(block?.parentElement?.children[1]).toBe(block);
    expect(block?.contains(hint)).toBe(true);
    expect(precedes(hint, summary)).toBe(true);
  });

  it("with no covered concept, err.noConcepts and 'Prøv igjen' take that place, before 'Sammendrag'", () => {
    render([], { ...SET, concepts: [concept("k-x", 1, false)] });
    const error = container.querySelector("#no-concepts-error");
    expect(error?.textContent).toContain(t("err.noConcepts"));
    expect(precedes(error, container.querySelector("#overview-summary"))).toBe(true);
    expect([...container.querySelectorAll("button")].some((b) => b.textContent === t("overview.start"))).toBe(false);
  });
});

describe("NoteOverview Readiness Score (Story 3.2)", () => {
  it("leads the study panel at headline size, before 'Start runde', with the gap note", () => {
    // 4 covered (k-a known), 1 not covered: 25 % and readiness.gapOne.
    render([row("k-a", "known"), row("k-b", "shaky")]);
    const headline = container.querySelector("p strong")?.closest("p");
    expect(headline?.textContent).toBe(`Klar for eksamen 25 % ${t("readiness.gapOne")}`);
    expect(headline?.parentElement?.firstElementChild).toBe(headline);
    const start = [...container.querySelectorAll("button")].find((b) => b.textContent === t("overview.start"));
    expect(precedes(headline!, start!)).toBe(true);
    expect(headline?.querySelector("a, button, [tabindex]")).toBeNull();
  });

  it("before the first Round (no rows): 0 %", () => {
    render([]);
    expect(container.textContent).toContain("Klar for eksamen 0 %");
  });

  it("zero eligible concepts: no score and no gap note, only err.noConcepts", () => {
    render([], { ...SET, concepts: [concept("k-x", 1, false), concept("k-y", 2, false)] });
    expect(container.textContent).not.toContain("Klar for eksamen");
    expect(container.textContent).not.toContain("begreper uten verifiserte elementer");
    expect(container.querySelector("#no-concepts-error")).not.toBeNull();
  });
});

const T = "2026-11-30T10:00:00.000Z";
const INTERRUPTED: RoundRecord = {
  schemaVersion: 1,
  roundId: "r-1",
  noteHash: "h",
  cacheKey: "h:2:m",
  number: 1,
  review: false,
  conceptIds: ["k-a", "k-b", "k-c", "k-d"],
  itemIds: ["k-a.fc1", "k-b.fc1", "k-c.fc1", "k-d.fc1"],
  optionOrder: {},
  answers: [
    { itemId: "k-a.fc1", knew: true, answeredAt: T },
    { itemId: "k-b.fc1", knew: false, answeredAt: T },
  ],
  status: "active",
  startedAt: T,
  completedAt: null,
};

describe("NoteOverview interrupted Round banner (Story 3.5)", () => {
  const region = () => container.querySelector('[role="region"]');
  const startButton = () => [...container.querySelectorAll("button")].find((b) => b.textContent === t("overview.start"));

  it("takes the start block's slot right under the score; 'Start runde' and its hint are not rendered", () => {
    render([], SET, INTERRUPTED);
    expect(region()?.getAttribute("aria-label")).toBe(t("banner.label"));
    expect(region()?.textContent).toContain("Du har en uferdig runde (2 av 4 besvart).");
    const panel = region()?.parentElement;
    expect(panel?.firstElementChild?.textContent?.startsWith("Klar for eksamen")).toBe(true);
    expect(panel?.children[1]).toBe(region());
    expect(startButton()).toBeUndefined();
    expect(container.querySelector("#start-hint")).toBeNull();
    expect(precedes(region(), container.querySelector("#overview-summary"))).toBe(true);
  });

  it("'Fortsett' re-reads the Round and opens its URL while it is still active", async () => {
    render([], SET, INTERRUPTED);
    push.mockReset();
    onReload.mockReset();
    readRound.mockReset();
    readRound.mockResolvedValue({ ok: true, value: INTERRUPTED });
    await act(async () => region()!.querySelector("button")!.click());
    expect(readRound).toHaveBeenCalledWith("r-1");
    expect(push).toHaveBeenCalledWith("/notat/h/runde/r-1");
    expect(onReload).not.toHaveBeenCalled();
  });

  it.each(["abandoned", "complete"] as const)(
    "'Fortsett' on a Round %s in another tab reloads in place: no navigation (item 19)",
    async (status) => {
      render([], SET, INTERRUPTED);
      push.mockReset();
      onReload.mockReset();
      readRound.mockReset();
      readRound.mockResolvedValue({ ok: true, value: { ...INTERRUPTED, status, completedAt: status === "complete" ? T : null } });
      await act(async () => region()!.querySelector("button")!.click());
      expect(onReload).toHaveBeenCalledTimes(1);
      expect(push).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["a failed read ({ ok: false })", () => readRound.mockResolvedValue({ ok: false, code: "err.generation" })],
    ["a rejected read", () => readRound.mockRejectedValue(new Error("blocked"))],
  ] as const)("'Fortsett' with %s opens the Round URL as before", async (_name, arrange) => {
    render([], SET, INTERRUPTED);
    push.mockReset();
    onReload.mockReset();
    readRound.mockReset();
    arrange();
    await act(async () => region()!.querySelector("button")!.click());
    expect(push).toHaveBeenCalledWith("/notat/h/runde/r-1");
    expect(onReload).not.toHaveBeenCalled();
  });

  it("a stale Round (an Item not in the shown set, or another key) shows no banner; 'Start runde' shows", () => {
    render([], SET, { ...INTERRUPTED, itemIds: [...INTERRUPTED.itemIds, "k-z.fc1"] });
    expect(region()).toBeNull();
    expect(startButton()).toBeDefined();
    render([], SET, { ...INTERRUPTED, cacheKey: "h:1:m" });
    expect(region()).toBeNull();
  });

  it("'Ny runde' fails: err.generation inside the region, described by 'Ny runde', which works again", async () => {
    push.mockReset();
    readNote.mockResolvedValue({ ok: true, value: NOTE });
    readConceptProgress.mockResolvedValue({ ok: true, value: [] });
    startRound.mockResolvedValue({ ok: false, code: "err.generation" });
    render([], SET, INTERRUPTED);
    const next = [...region()!.querySelectorAll("button")].find((b) => b.textContent === t("result.next"))!;
    await act(async () => next.click());
    expect(startRound).toHaveBeenCalledTimes(1);
    const alert = region()!.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(t("err.generation"));
    expect(next.getAttribute("aria-describedby")).toBe("banner-error");
    expect(next.hasAttribute("aria-disabled")).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it("no banner for a Round with 0 answers, or one no longer active", () => {
    render([], SET, { ...INTERRUPTED, answers: [] });
    expect(region()).toBeNull();
    render([], SET, { ...INTERRUPTED, status: "abandoned" });
    expect(region()).toBeNull();
    expect(startButton()).toBeDefined();
  });
});

describe("NoteOverview 'Eksamen om en time' (Story 4.6)", () => {
  const panicButton = () => [...container.querySelectorAll("button")].find((b) => b.textContent === t("panic.button"));
  const startButton = () => [...container.querySelectorAll("button")].find((b) => b.textContent === t("overview.start"));

  it("flag off: no Panic Mode entry, 'Start runde' unchanged", () => {
    flags.panicMode = false;
    render([]);
    expect(panicButton()).toBeUndefined();
    expect(startButton()).toBeDefined();
  });

  it("flag on: a secondary button right after 'Start runde', in the start block, before the hint", () => {
    flags.panicMode = true;
    render([]);
    const panic = panicButton();
    expect(panic?.getAttribute("data-variant")).toBe("secondary");
    expect(startButton()?.nextElementSibling).toBe(panic);
    expect(precedes(panic!, container.querySelector("#start-hint"))).toBe(true);
  });

  it("flag on, with the interrupted Round banner: hidden", () => {
    flags.panicMode = true;
    render([], SET, INTERRUPTED);
    expect(container.querySelector('[role="region"]')).not.toBeNull();
    expect(panicButton()).toBeUndefined();
  });

  it("flag on, with no covered concept: hidden (err.noConcepts shows)", () => {
    flags.panicMode = true;
    render([], { ...SET, concepts: [concept("k-x", 1, false)] });
    expect(container.querySelector("#no-concepts-error")).not.toBeNull();
    expect(panicButton()).toBeUndefined();
  });

  it("starts a Panic Round through the shared start path (startRound gets panic: true, review: false)", async () => {
    flags.panicMode = true;
    push.mockReset();
    startRound.mockReset();
    readNote.mockResolvedValue({ ok: true, value: NOTE });
    readConceptProgress.mockResolvedValue({ ok: true, value: [row("k-c", "shaky")] });
    startRound.mockImplementation(async (composition: { round: Omit<RoundRecord, "number" | "schemaVersion"> }) => ({
      ok: true,
      value: { ...composition.round, number: 1, schemaVersion: 1 },
    }));
    render([]);
    await act(async () => panicButton()!.click());
    expect(startRound).toHaveBeenCalledTimes(1);
    const { round } = startRound.mock.calls[0][0];
    expect(round).toMatchObject({ panic: true, review: false, conceptIds: ["k-c", "k-a", "k-b", "k-d"] });
    expect(push).toHaveBeenCalledWith(`/notat/h/runde/${round.roundId}`);
  });

  it("a failed start shows err.generation, described by both buttons, which work again", async () => {
    flags.panicMode = true;
    startRound.mockReset();
    readNote.mockResolvedValue({ ok: true, value: NOTE });
    readConceptProgress.mockResolvedValue({ ok: true, value: [] });
    startRound.mockResolvedValue({ ok: false, code: "err.generation" });
    render([]);
    await act(async () => panicButton()!.click());
    expect(container.querySelector("#start-error")?.textContent).toContain(t("err.generation"));
    expect(panicButton()?.getAttribute("aria-describedby")).toBe("start-error");
    expect(startButton()?.getAttribute("aria-describedby")).toBe("start-hint start-error");
    expect(panicButton()?.hasAttribute("aria-disabled")).toBe(false);
  });
});
