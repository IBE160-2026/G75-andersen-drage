// @vitest-environment happy-dom
// Story 3.7 (epic-1 retro R4): Notatoversikt tells an unreadable Note from a missing one. Unreadable → the
// Note is reset (`resetNoteIfInvalid`) and `storage.reset` is the heading; missing → `note.missing` as before.
// Epic-3 retro item 17: the reset rule runs first, before the records load; a skipped (newer) Note is missing.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../../../i18n/messages";

const FAILED = { ok: false as const, code: "err.generation" as const };
const readNote = vi.fn();
const resetNoteIfInvalid = vi.fn();
vi.mock("next/navigation", () => ({ useParams: () => ({ noteHash: "a".repeat(64) }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../../../storage/db", () => ({
  readNote: (hash: string) => readNote(hash),
  readStudySet: vi.fn(),
  readConceptProgress: vi.fn(),
  readInterruptedRound: vi.fn(),
  resetNoteIfInvalid: (hash: string) => resetNoteIfInvalid(hash),
}));
vi.mock("../../../components/NoteSession/NoteSession", () => ({ useNoteSession: () => ({ setSession: vi.fn() }) }));
vi.mock("../../../components/StudyLayout/StudyLayout", () => ({ useWide: () => true }));
vi.mock("../../../components/NoteOverview/NoteOverview", () => ({ NoteOverview: () => <p id="overview-stub" /> }));
vi.mock("../../../components/Generating/Generating", () => ({ Generating: () => <p id="generating-stub" /> }));

const { default: NoteOverviewPage } = await import("./page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  readNote.mockReset();
  resetNoteIfInvalid.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Notatoversikt, unreadable vs missing (Story 3.7)", () => {
  it("an unreadable Note is reset and shows storage.reset with the way back", async () => {
    readNote.mockResolvedValue(FAILED);
    resetNoteIfInvalid.mockResolvedValue({ ok: true, value: "reset" });
    await act(async () => root.render(<NoteOverviewPage />));
    expect(resetNoteIfInvalid).toHaveBeenCalledWith("a".repeat(64));
    // Item 17: reset before any load.
    expect(readNote).not.toHaveBeenCalled();
    expect(container.querySelector("h1")?.textContent).toBe(t("storage.reset"));
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/");
  });

  it("a missing Note keeps note.missing", async () => {
    readNote.mockResolvedValue(FAILED);
    resetNoteIfInvalid.mockResolvedValue({ ok: true, value: "kept" });
    await act(async () => root.render(<NoteOverviewPage />));
    expect(container.querySelector("h1")?.textContent).toBe(t("note.missing"));
  });

  it("item 17: a Note with a newer record (skipped) reads as missing and is not loaded", async () => {
    resetNoteIfInvalid.mockResolvedValue({ ok: true, value: "skipped" });
    await act(async () => root.render(<NoteOverviewPage />));
    expect(container.querySelector("h1")?.textContent).toBe(t("note.missing"));
    expect(readNote).not.toHaveBeenCalled();
  });

  it("a failed reset reads as missing", async () => {
    readNote.mockResolvedValue(FAILED);
    resetNoteIfInvalid.mockResolvedValue(FAILED);
    await act(async () => root.render(<NoteOverviewPage />));
    expect(container.querySelector("h1")?.textContent).toBe(t("note.missing"));
  });
});
