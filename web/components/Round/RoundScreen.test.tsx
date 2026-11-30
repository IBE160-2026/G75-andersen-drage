// @vitest-environment happy-dom
// Story 2.2: Flashcard focus on the Round screen (UX-DR13): 'Snu kortet' focuses the answer; a saved mark
// shows the next card with focus on its h2; a failed save keeps the card revealed with err.generation.
// Storage and the router are stubbed; db.test.ts covers the transaction itself.
// Story 3.2: a stored mark also updates the NoteSession's progress row (the top bar's Readiness Score).
// Story 3.5 (F2b): a failed mark or answer re-reads the Round; not active → replace to Notatoversikt.
import { act, StrictMode, useEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pageTitle, t } from "../../i18n/messages";
import type { ConceptProgressRecord, FlashcardMark, NoteRecord, RoundRecord, StudySetRecord } from "../../storage/db";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

const recordFlashcardMark = vi.fn();
const recordQuizAnswer = vi.fn();
const readRound = vi.fn();
vi.mock("../../storage/db", () => ({
  recordFlashcardMark: (mark: FlashcardMark) => recordFlashcardMark(mark),
  recordQuizAnswer: (input: unknown) => recordQuizAnswer(input),
  readRound: (roundId: string) => readRound(roundId),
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
  readRound.mockReset();
  readRound.mockResolvedValue({ ok: true, value: ROUND });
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
    readRound.mockResolvedValue({ ok: true, value: { ...ROUND, status: "abandoned" } });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(readRound).toHaveBeenCalledWith("r-1");
    expect(replace).toHaveBeenCalledWith("/notat/h");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    // Stays pending while it leaves: a second press stores nothing.
    expect(button(t("card.known")).getAttribute("aria-disabled")).toBe("true");
  });

  it("completed elsewhere: the same", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    readRound.mockResolvedValue({ ok: true, value: { ...ROUND, status: "complete", completedAt: T } });
    await click(t("card.reveal"));
    await click(t("card.unknown"));
    expect(replace).toHaveBeenCalledWith("/notat/h");
  });

  it("a failed mark with the Round still active (or unreadable): err.generation and retry, no navigation", async () => {
    recordFlashcardMark.mockResolvedValue({ ok: false, code: "err.generation" });
    await click(t("card.reveal"));
    await click(t("card.known"));
    expect(replace).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(t("err.generation"));
    readRound.mockResolvedValue({ ok: false, code: "err.generation" });
    await click(t("card.known"));
    expect(recordFlashcardMark).toHaveBeenCalledTimes(2);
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
    readRound.mockResolvedValue({ ok: true, value: { ...quizRound, status: "abandoned" } });
    const option = container.querySelector<HTMLButtonElement>("ul button")!;
    await act(async () => option.click());
    expect(recordQuizAnswer).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/notat/h");
  });
});
