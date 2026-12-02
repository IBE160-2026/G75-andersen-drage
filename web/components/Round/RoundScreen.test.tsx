// @vitest-environment happy-dom
// Story 2.2: Flashcard focus on the Round screen (UX-DR13): 'Snu kortet' focuses the answer; a saved mark
// shows the next card with focus on its h2; a failed save keeps the card revealed with err.generation.
// Storage and the router are stubbed; db.test.ts covers the transaction itself.
// Story 3.2: a stored mark also updates the NoteSession's progress row (the top bar's Readiness Score).
// Story 3.5 (F2b): a failed mark or answer re-reads the Round; not active → replace to Notatoversikt.
// Epic-4 retro item 23 (F3): a Round no longer stored counts as left too; an unreadable one does not.
// Story 4.6: a Panic Round shows panic.start for the whole Round, also when resumed; a normal Round does not.
import { act, StrictMode, useEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { format, pageTitle, t } from "../../i18n/messages";
import type { ConceptProgressRecord, FlashcardMark, NoteRecord, RoundRecord, StudySetRecord } from "../../storage/db";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

const recordFlashcardMark = vi.fn();
const recordQuizAnswer = vi.fn();
const readRoundStatus = vi.fn();
vi.mock("../../storage/db", () => ({
  recordFlashcardMark: (mark: FlashcardMark) => recordFlashcardMark(mark),
  recordQuizAnswer: (input: unknown) => recordQuizAnswer(input),
  readRoundStatus: (roundId: string) => readRoundStatus(roundId),
}));

// Story 3.6: the Round screen reads the settled status for 'Forklar enklere'; the client is stubbed.
vi.mock("../AppSettings/AppSettings", () => ({
  useAppSettings: () => ({ waitForStatus: async () => null, settings: { schemaVersion: 1 } }),
}));
// Story 4.1: these tests pin the Tab/Enter/Space button behaviour (Stories 2.2–2.3) with features.shortcuts
// off; Round/useShortcuts.test.tsx covers the shortcuts, hints and aria-keyshortcuts with it on.
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
vi.mock("../../features", () => ({ features: { ...shipped, shortcuts: false } }));
const requestSimpler = vi.fn();
const simplerNeedsStatus = vi.fn((_noteKey: string) => false);
vi.mock("../../api/simpler", () => ({
  requestSimpler: (options: unknown) => requestSimpler(options),
  simplerNeedsStatus: (noteKey: string) => simplerNeedsStatus(noteKey),
}));

const { RoundScreen } = await import("./Round");
const { NoteSessionProvider, useNoteSession } = await import("../NoteSession/NoteSession");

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
      flashcards: [
        { id: "k-a.fc1", front: "Forside 1", back: "Svar 1", ...ref },
        { id: "k-a.fc2", front: "Forside 2", back: "Svar 2", ...ref },
      ],
      quizQuestions: [],
    },
  ],
};
const ROUND: RoundRecord = {
  schemaVersion: 1,
  roundId: "r-1",
  noteHash: "h",
  cacheKey: "h:2:m",
  number: 1,
  review: false,
  conceptIds: ["k-a"],
  itemIds: ["k-a.fc1", "k-a.fc2"],
  optionOrder: {},
  answers: [],
  status: "active",
  startedAt: T,
  completedAt: null,
};
const ROW: ConceptProgressRecord = { schemaVersion: 1, noteHash: "h", keyConceptId: "k-a", state: "new", lastShownAt: T, lastUsedQuizQuestionId: null };

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  recordFlashcardMark.mockReset();
  recordQuizAnswer.mockReset();
  readRoundStatus.mockReset();
  readRoundStatus.mockResolvedValue({ ok: true, value: "active" });
  push.mockReset();
  replace.mockReset();
  act(() => root.render(<RoundScreen note={NOTE} studySet={SET} round={ROUND} progress={[ROW]} wide />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const button = (name: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === name) as HTMLButtonElement;

async function click(name: string) {
  await act(async () => {
    button(name).click();
  });
}

describe("RoundScreen mount", () => {
  it("in Strict Mode (effects run twice) the h1 keeps focus, not the Item h2", () => {
    act(() => root.unmount());
    root = createRoot(container);
    act(() =>
      root.render(
        <StrictMode>
          <RoundScreen note={NOTE} studySet={SET} round={ROUND} progress={[ROW]} wide />
        </StrictMode>,
      ),
    );
    expect(document.activeElement?.tagName).toBe("H1");
  });
});

describe("RoundScreen Panic Round start line (Story 4.6)", () => {
  const line = () => [...container.querySelectorAll("p")].find((p) => p.textContent?.startsWith("Eksamen om en time"));

  it("a normal Round shows no panic.start", () => {
    expect(line()).toBeUndefined();
  });

  it("a one-concept Panic Round shows the singular panic.startOne, in round.review's slot", () => {
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<RoundScreen note={NOTE} studySet={SET} round={{ ...ROUND, panic: true }} progress={[ROW]} wide />));
    expect(line()?.textContent).toBe(t("panic.startOne"));
    expect(line()?.textContent).toBe("Eksamen om en time: det viktigste begrepet.");
    expect(container.textContent).not.toContain(t("round.review"));
  });

  it("a Panic Round with several concepts shows panic.start with n = its concept count", () => {
    act(() => root.unmount());
    root = createRoot(container);
    const round = { ...ROUND, panic: true, conceptIds: [...ROUND.conceptIds, "k-x"] };
    act(() => root.render(<RoundScreen note={NOTE} studySet={SET} round={round} progress={[ROW]} wide />));
    expect(line()?.textContent).toBe(format("panic.start", { n: "2" }));
    expect(line()?.textContent).toBe("Eksamen om en time: de 2 viktigste begrepene.");
  });

  it("a resumed Panic Round ('Fortsett', an answer stored) still shows it", () => {
    const resumed: RoundRecord = { ...ROUND, panic: true, answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }] };
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<RoundScreen note={NOTE} studySet={SET} round={resumed} progress={[ROW]} wide />));
    expect(container.querySelector("h2")?.textContent).toBe("Kort 2 av 2");
    expect(line()?.textContent).toBe(t("panic.startOne"));
  });
});

describe("RoundScreen Flashcards", () => {
  it("'Snu kortet' shows the answer and focuses it", async () => {
    expect(container.textContent).not.toContain("Svar 1");
    await click(t("card.reveal"));
    expect(document.activeElement?.textContent).toBe("Svar 1");
  });

  it("a saved mark shows the next card with focus on its h2 and the updated chip", async () => {
    recordFlashcardMark.mockResolvedValue({
      ok: true,
      value: { round: { ...ROUND, answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }] }, progress: { ...ROW, state: "known" } },
    });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(recordFlashcardMark).toHaveBeenCalledWith(
      expect.objectContaining({ roundId: "r-1", itemId: "k-a.fc1", keyConceptId: "k-a", knew: true, state: "known" }),
    );
    expect(document.activeElement?.tagName).toBe("H2");
    expect(document.activeElement?.textContent).toBe("Kort 2 av 2");
    expect(container.textContent).toContain("Forside 2");
    expect(container.textContent).not.toContain("Svar 2");
    expect(container.querySelector("[data-state]")?.textContent).toBe(t("mastery.known"));
  });

  it("a failed save keeps the card revealed with err.generation, named by both marks", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    await click(t("card.reveal"));
    await click(t("card.unknown"));
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(t("err.generation"));
    expect(button(t("card.known")).getAttribute("aria-describedby")).toBe(alert?.id);
    expect(container.textContent).toContain("Svar 1");
  });

  it("the mark that completes a Round without Quiz Questions replaces it with Notatoversikt, not Resultat", async () => {
    recordFlashcardMark.mockResolvedValue({
      ok: true,
      value: { round: { ...ROUND, status: "complete", completedAt: T, answers: [] }, progress: ROW },
    });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(replace).toHaveBeenCalledWith("/notat/h");
    expect(push).not.toHaveBeenCalled();
  });
});

describe("RoundScreen, last card to the Quiz part (Story 2.3)", () => {
  it("the last mark shows the first question with focus on 'Spørsmål 1 av 1' and the page title 'Runde 1, quiz'", async () => {
    const set: StudySetRecord = {
      ...SET,
      concepts: [
        {
          ...SET.concepts[0],
          quizQuestions: [{ id: "k-a.qq1", question: "Stammen?", options: ["a", "b", "c", "d"], correctIndex: 0, ...ref }],
        },
      ],
    };
    const round: RoundRecord = {
      ...ROUND,
      itemIds: ["k-a.fc1", "k-a.fc2", "k-a.qq1"],
      optionOrder: { "k-a.qq1": [0, 1, 2, 3] },
      answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }],
    };
    act(() => root.render(<RoundScreen note={NOTE} studySet={set} round={round} progress={[ROW]} wide />));
    expect(document.title).toBe(pageTitle({ key: "round.title", vars: { n: "1" } }, "Notat"));
    recordFlashcardMark.mockResolvedValue({
      ok: true,
      value: { round: { ...round, answers: [...round.answers, { itemId: "k-a.fc2", knew: false, answeredAt: T }] }, progress: ROW },
    });
    await click(t("card.reveal"));
    await click(t("card.unknown"));
    expect(document.activeElement?.tagName).toBe("H2");
    expect(document.activeElement?.textContent).toBe("Spørsmål 1 av 1");
    expect(document.title).toBe(pageTitle({ key: "round.title.quiz", vars: { n: "1" } }, "Notat"));
    expect(container.textContent).toContain("Stammen?");
  });
});

describe("RoundScreen and the NoteSession (Story 3.2)", () => {
  it("a stored mark merges its row into the session progress, so the Readiness Score recomputes", async () => {
    let seen: readonly ConceptProgressRecord[] | null = null;
    function Probe({ children }: { children: ReactNode }) {
      const { session, setSession } = useNoteSession();
      useEffect(() => setSession({ note: NOTE, studySet: SET, progress: [ROW] }), [setSession]);
      seen = session?.progress ?? null;
      return session ? <>{children}</> : null;
    }
    act(() =>
      root.render(
        <NoteSessionProvider>
          <Probe>
            <RoundScreen note={NOTE} studySet={SET} round={ROUND} progress={[ROW]} wide />
          </Probe>
        </NoteSessionProvider>,
      ),
    );
    expect(seen).toEqual([ROW]);
    recordFlashcardMark.mockResolvedValue({
      ok: true,
      value: { round: { ...ROUND, answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }] }, progress: { ...ROW, state: "known" } },
    });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(seen).toEqual([{ ...ROW, state: "known" }]);
  });
});

describe("RoundScreen, a Round ended elsewhere (Story 3.5, F2b)", () => {
  it("a failed mark on a Round abandoned in another tab: replace to Notatoversikt, no error text", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    readRoundStatus.mockResolvedValue({ ok: true, value: "abandoned" });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(readRoundStatus).toHaveBeenCalledWith("r-1");
    expect(replace).toHaveBeenCalledWith("/notat/h");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    // Stays pending while it leaves: a second press stores nothing.
    expect(button(t("card.known")).getAttribute("aria-disabled")).toBe("true");
  });

  it("completed elsewhere: the same", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    readRoundStatus.mockResolvedValue({ ok: true, value: "complete" });
    await click(t("card.reveal"));
    await click(t("card.unknown"));
    expect(replace).toHaveBeenCalledWith("/notat/h");
  });

  it("deleted elsewhere ('Slett for godt' or an import in another tab): the Round is gone, replace to Notatoversikt", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    readRoundStatus.mockResolvedValue({ ok: true, value: "missing" });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(replace).toHaveBeenCalledWith("/notat/h");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("a failed mark with the Round still active (or unreadable): err.generation and retry, no navigation", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(replace).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(t("err.generation"));
    readRoundStatus.mockResolvedValue({ ok: false, code: "err.generation" });
    await click(t("card.known"));
    expect(recordFlashcardMark).toHaveBeenCalledTimes(2);
    expect(replace).not.toHaveBeenCalled();
    readRoundStatus.mockRejectedValue(new Error("blocked"));
    await click(t("card.known"));
    expect(recordFlashcardMark).toHaveBeenCalledTimes(3);
    expect(replace).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("a failed Quiz answer on an abandoned Round: replace to Notatoversikt", async () => {
    const quizSet: StudySetRecord = {
      ...SET,
      concepts: [
        {
          ...SET.concepts[0],
          quizQuestions: [{ id: "k-a.qq1", question: "Spørsmål?", options: ["A", "B", "C", "D"], correctIndex: 0, ...ref }],
        },
      ],
    };
    const quizRound: RoundRecord = {
      ...ROUND,
      itemIds: ["k-a.fc1", "k-a.qq1"],
      optionOrder: { "k-a.qq1": [0, 1, 2, 3] },
      answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }],
    };
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<RoundScreen note={NOTE} studySet={quizSet} round={quizRound} progress={[ROW]} wide />));
    recordQuizAnswer.mockResolvedValue({ ok: false, code: "err.generation" });
    readRoundStatus.mockResolvedValue({ ok: true, value: "abandoned" });
    const option = container.querySelector<HTMLButtonElement>("ul button")!;
    await act(async () => option.click());
    expect(recordQuizAnswer).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/notat/h");
  });
});

describe("Explain Simpler on the Round screen (Story 3.6)", () => {
  const BARE = "b".repeat(64);
  const TEXT = "Normalisering betyr at data ikke lagres dobbelt i databasen, sier forelesningen.";
  const QUOTE = "data ikke lagres dobbelt i databasen";
  const sref = { passageId: "p1", quote: QUOTE };
  const sNote: NoteRecord = { ...NOTE, noteHash: `demo:${BARE}`, passages: [{ id: "p1", text: TEXT }] };
  const sSet: StudySetRecord = {
    ...SET,
    concepts: [
      {
        ...SET.concepts[0],
        flashcards: [
          { id: "k-a.fc1", front: "Forside 1", back: "Svar 1", ...sref },
          { id: "k-a.fc2", front: "Forside 2", back: "Svar 2", ...sref },
        ],
        quizQuestions: [{ id: "k-a.qq1", question: "Stammen?", options: ["a", "b", "c", "d"], correctIndex: 2, ...sref }],
      },
    ],
  };
  const sRound: RoundRecord = { ...ROUND, itemIds: ["k-a.fc1", "k-a.fc2", "k-a.qq1"], optionOrder: { "k-a.qq1": [0, 1, 2, 3] } };
  const EXPLANATION = { text: "Hver opplysning står bare ett sted.", passageId: "p1", quote: QUOTE, language: "nb", model: "m", promptVersion: "1" };

  let answer: (result: unknown) => void;
  const simplerButton = () => button(t("simpler.button"));
  const status = () => container.querySelector('[role="status"]');

  function renderRound(round: RoundRecord = sRound) {
    act(() => root.unmount());
    root = createRoot(container);
    act(() => root.render(<RoundScreen note={sNote} studySet={sSet} round={round} progress={[ROW]} wide />));
  }

  beforeEach(() => {
    requestSimpler.mockReset();
    requestSimpler.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    renderRound();
  });

  async function press() {
    simplerButton().focus();
    await act(async () => simplerButton().click());
  }

  async function settle(result: unknown) {
    await act(async () => answer(result));
  }

  it("only on the revealed back, after the marks; no request without a press", async () => {
    expect(simplerButton()).toBeUndefined();
    await click(t("card.reveal"));
    const actions = [...simplerButton().parentElement!.querySelectorAll("button")].map((b) => b.textContent);
    expect(actions).toEqual([t("card.unknown"), t("card.known"), t("simpler.button")]);
    expect(simplerButton().dataset.variant).toBe("ghost");
    expect(requestSimpler).not.toHaveBeenCalled();
    expect(status()?.textContent).toBe("");
  });

  it("one press: one request with the Note key, pending in place, a second press sends nothing", async () => {
    await click(t("card.reveal"));
    await press();
    expect(requestSimpler).toHaveBeenCalledTimes(1);
    expect(requestSimpler.mock.calls[0][0]).toMatchObject({
      noteKey: `demo:${BARE}`,
      itemId: "k-a.fc1",
      passage: { id: "p1", text: TEXT },
      item: { question: "Forside 1", answer: "Svar 1", quote: QUOTE },
    });
    // Epic-3 retro F2: the status check is asked about this Note, not the Demo Mode setting.
    expect(simplerNeedsStatus).toHaveBeenCalledWith(`demo:${BARE}`);
    expect(simplerButton().getAttribute("aria-disabled")).toBe("true");
    expect(status()?.textContent).toBe(t("simpler.pending"));
    await press();
    expect(requestSimpler).toHaveBeenCalledTimes(1);
  });

  it("an accepted result: the text with lang, its Quote block and 'Kilde: P1'; focus stays on the button", async () => {
    await click(t("card.reveal"));
    await press();
    await settle({ ok: true, explanation: EXPLANATION });
    const text = [...container.querySelectorAll("p")].find((p) => p.textContent === EXPLANATION.text)!;
    expect(text.getAttribute("lang")).toBe("nb");
    expect(status()?.contains(text)).toBe(true);
    const figure = text.parentElement!.nextElementSibling!;
    expect(figure.tagName).toBe("FIGURE");
    expect(figure.textContent).toContain(QUOTE);
    expect(figure.querySelector("figcaption button")?.textContent).toBe("Kilde: P1");
    expect(document.activeElement).toBe(simplerButton());
    expect(simplerButton().getAttribute("aria-disabled")).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it.each([
    ["a Quote not in the Passage", { ok: true, explanation: { ...EXPLANATION, quote: "et sitat som ikke står i notatet" } }],
    ["another Passage", { ok: true, explanation: { ...EXPLANATION, passageId: "p2" } }],
    ["a failed request", { ok: false, code: "simpler.fail" }],
  ])("%s: simpler.fail with the Item's own Quote", async (_name, result) => {
    await click(t("card.reveal"));
    await press();
    await settle(result);
    const alert = container.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain(t("simpler.fail"));
    const figure = alert.nextElementSibling!;
    expect(figure.tagName).toBe("FIGURE");
    expect(figure.textContent).toContain(QUOTE);
    expect(container.textContent).not.toContain(EXPLANATION.text);
    expect(document.activeElement).toBe(simplerButton());
  });

  it("the next Item drops the explanation; a late response for an Item no longer shown is discarded", async () => {
    recordFlashcardMark.mockResolvedValue({
      ok: true,
      value: { round: { ...sRound, answers: [{ itemId: "k-a.fc1", knew: true, answeredAt: T }] }, progress: ROW },
    });
    await click(t("card.reveal"));
    await press();
    const signal = (requestSimpler.mock.calls[0][0] as { signal: AbortSignal }).signal;
    await click(t("card.known"));
    expect(signal.aborted).toBe(true);
    await settle({ ok: true, explanation: EXPLANATION });
    await click(t("card.reveal"));
    expect(container.textContent).toContain("Svar 2");
    expect(container.textContent).not.toContain(EXPLANATION.text);
    expect(simplerButton().getAttribute("aria-disabled")).toBeNull();
    expect(status()?.textContent).toBe("");
  });

  it("Quiz: on the answered question only, before the advance control", async () => {
    renderRound({
      ...sRound,
      answers: [
        { itemId: "k-a.fc1", knew: true, answeredAt: T },
        { itemId: "k-a.fc2", knew: true, answeredAt: T },
      ],
    });
    expect(simplerButton()).toBeUndefined();
    recordQuizAnswer.mockResolvedValue({
      ok: true,
      value: {
        round: {
          ...sRound,
          answers: [
            { itemId: "k-a.fc1", knew: true, answeredAt: T },
            { itemId: "k-a.fc2", knew: true, answeredAt: T },
            { itemId: "k-a.qq1", choice: 0, answeredAt: T },
          ],
        },
        progress: ROW,
      },
    });
    await act(async () => container.querySelector<HTMLButtonElement>("ul button")!.click());
    const actions = [...simplerButton().parentElement!.querySelectorAll("button")].map((b) => b.textContent);
    expect(actions).toEqual([t("simpler.button"), t("quiz.next")]);
    await press();
    expect(requestSimpler.mock.calls[0][0]).toMatchObject({ itemId: "k-a.qq1", item: { question: "Stammen?", answer: "c", quote: QUOTE } });
  });
});
