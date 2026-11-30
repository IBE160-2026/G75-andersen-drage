// @vitest-environment happy-dom
// Story 3.5 (F2a): useStartRound composes from the Note's current Study Set. When another tab has replaced
// the set (a new currentCacheKey), it reads that set and composes from it; a missing Note or set is a
// failure with nothing stored. Storage and the router are stubbed.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConceptProgressRecord, NoteRecord, RoundRecord, StorageResult, StudySetRecord } from "../../storage/db";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const readNote = vi.fn<(noteHash: string) => Promise<StorageResult<NoteRecord>>>();
const readStudySet = vi.fn<(cacheKey: string) => Promise<StorageResult<StudySetRecord>>>();
const readConceptProgress = vi.fn<(noteHash: string) => Promise<StorageResult<ConceptProgressRecord[]>>>();
const startRound = vi.fn<(composition: { round: Omit<RoundRecord, "number" | "schemaVersion"> }) => Promise<StorageResult<RoundRecord>>>();
vi.mock("../../storage/db", () => ({ readNote, readStudySet, readConceptProgress, startRound }));

const { useStartRound } = await import("./useStartRound");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const concept = (id: string) => ({
  id,
  name: id,
  centralityRank: 1,
  covered: true,
  flashcards: [{ id: `${id}.fc1`, front: "F", back: "B", passageId: "p1", quote: "q" }],
  quizQuestions: [],
});
const OLD_SET: StudySetRecord = {
  schemaVersion: 1,
  noteHash: "h",
  cacheKey: "h:2:m",
  model: "m",
  promptVersion: "2",
  language: "nb",
  summaryPoints: [],
  concepts: [concept("k-old")],
};
const NEW_SET: StudySetRecord = { ...OLD_SET, cacheKey: "h:3:m", concepts: [concept("k-new")] };
const NOTE: NoteRecord = {
  schemaVersion: 1,
  noteHash: "h",
  title: "Notat",
  sourceType: "md",
  wordCount: 1,
  passages: [{ id: "p1", text: "q" }],
  normalizationVersion: 1,
  currentCacheKey: OLD_SET.cacheKey,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt: null,
};

let container: HTMLDivElement;
let root: Root;
let hook: ReturnType<typeof useStartRound>;

function Probe() {
  hook = useStartRound(NOTE, OLD_SET);
  return null;
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  for (const mock of [push, readNote, readStudySet, readConceptProgress, startRound]) mock.mockReset();
  readConceptProgress.mockResolvedValue({ ok: true, value: [] });
  startRound.mockImplementation(async ({ round }) => ({ ok: true, value: { ...round, number: 1, schemaVersion: 1 } }));
  act(() => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("useStartRound (Story 3.5, F2a)", () => {
  it("the shown set is current: composes from it without reading another set", async () => {
    readNote.mockResolvedValue({ ok: true, value: NOTE });
    await act(async () => hook.start());
    expect(readStudySet).not.toHaveBeenCalled();
    expect(startRound.mock.calls[0][0].round).toMatchObject({ cacheKey: "h:2:m", conceptIds: ["k-old"] });
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("another tab replaced the set: composes from the Note's current set and opens the Round", async () => {
    readNote.mockResolvedValue({ ok: true, value: { ...NOTE, currentCacheKey: NEW_SET.cacheKey } });
    readStudySet.mockResolvedValue({ ok: true, value: NEW_SET });
    await act(async () => hook.start());
    expect(readStudySet).toHaveBeenCalledWith("h:3:m");
    const { round } = startRound.mock.calls[0][0];
    expect(round).toMatchObject({ cacheKey: "h:3:m", conceptIds: ["k-new"], itemIds: ["k-new.fc1"] });
    expect(push).toHaveBeenCalledWith(`/notat/h/runde/${round.roundId}`);
    expect(hook.failed).toBe(false);
  });

  it("a missing Note or a missing current set: a failure, nothing stored", async () => {
    readNote.mockResolvedValue({ ok: false, code: "err.generation" });
    await act(async () => hook.start());
    expect(hook.failed).toBe(true);
    readNote.mockResolvedValue({ ok: true, value: { ...NOTE, currentCacheKey: NEW_SET.cacheKey } });
    readStudySet.mockResolvedValue({ ok: false, code: "err.generation" });
    await act(async () => hook.start());
    expect(hook.failed).toBe(true);
    expect(startRound).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("the key changed between compose and store (startRound fails): failed, not pending", async () => {
    readNote.mockResolvedValue({ ok: true, value: NOTE });
    startRound.mockResolvedValue({ ok: false, code: "err.generation" });
    await act(async () => hook.start());
    expect(hook).toMatchObject({ failed: true, pending: false });
    expect(push).not.toHaveBeenCalled();
  });
});
