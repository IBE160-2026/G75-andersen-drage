// @vitest-environment happy-dom
// Story 4.3: Arkiv. Flag off: notFound(). Flag on: the archived Notes of the current mode, sorted like Start, as
// Arkiv rows; `archive.empty` when there are none. 'Gjenopprett' / 'Slett for godt' remove the row, announce
// `restore.done` / `delete.done` politely and move focus (next 'Gjenopprett', else previous, else the h1). The
// delete dialog opens unless the warning is off; Esc returns focus to the trigger; 'Ikke spør igjen' + 'Slett'
// turns the warning off. A failed delete keeps the row. Storage and the settings are stubbed.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureName } from "../../features";
import { t } from "../../i18n/messages";
import type { NoteList, NoteRecord, StorageResult } from "../../storage/db";

const listNotes = vi.fn<() => Promise<StorageResult<NoteList>>>();
const setArchived = vi.fn<(noteHash: string, archived: boolean) => Promise<StorageResult<NoteRecord>>>();
const deleteNote = vi.fn<(noteHash: string) => Promise<StorageResult<void>>>();
const setDeleteWarning = vi.fn();
const settings: { demoMode?: boolean; deleteWarning?: boolean } = {};
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("next/navigation", () => ({ notFound: () => notFound() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../storage/db", () => ({
  listNotes: () => listNotes(),
  setArchived: (noteHash: string, archived: boolean) => setArchived(noteHash, archived),
  deleteNote: (noteHash: string) => deleteNote(noteHash),
}));
vi.mock("../../components/AppSettings/AppSettings", () => ({ useAppSettings: () => ({ settings, setDeleteWarning }) }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { default: ArchivePage } = await import("./page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HASH = (c: string) => c.repeat(64);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};
const note = (noteHash: string, title: string, lastPractisedAt: string | null): NoteRecord => ({
  schemaVersion: 1,
  noteHash,
  title,
  sourceType: "md",
  wordCount: 200,
  passages: [],
  normalizationVersion: 1,
  currentCacheKey: `${noteHash}:2:m`,
  archived: true,
  importanceLevel: 2,
  lastPractisedAt,
});
const a = note(HASH("a"), "A", daysAgo(0));
const b = note(HASH("b"), "B", daysAgo(1));
const c = note(HASH("c"), "C", daysAgo(2));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(flags, shipped, { archive: true });
  for (const key of Object.keys(settings)) delete settings[key as keyof typeof settings];
  for (const fn of [listNotes, setArchived, deleteNote, setDeleteWarning, notFound]) fn.mockClear();
  // Retro-4 item 23: setArchived returns the written Note.
  setArchived.mockReset().mockImplementation(async (noteHash, archived) => {
    const stored = [a, b, c].find((n) => n.noteHash === noteHash) ?? a;
    return { ok: true, value: { ...stored, archived } };
  });
  deleteNote.mockReset().mockResolvedValue({ ok: true, value: undefined });
  container = document.createElement("div");
  container.id = "main";
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

async function render(archived: NoteRecord[], entries: NoteRecord[] = []) {
  const entry = (n: NoteRecord) => ({ note: n, concepts: null, progress: [] });
  listNotes.mockResolvedValue({ ok: true, value: { entries: entries.map(entry), archived: archived.map(entry), reset: [] } });
  await act(async () => root.render(<ArchivePage />));
}

const rows = () => [...container.querySelectorAll("ul > li")];
const titles = () => rows().map((li) => li.querySelector("p")?.textContent);
const status = () => container.querySelector("[role=status]")!;
const rowButton = (title: string, name: string) =>
  [...rows().find((li) => li.querySelector("p")?.textContent === title)!.querySelectorAll("button")].find((el) => el.textContent === name)!;
const restoreButton = (title: string) => rowButton(title, t("archive.restore"));
const deleteButton = (title: string) => rowButton(title, t("archive.delete"));
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const dialogButton = (name: string) => [...dialog()!.querySelectorAll("button")].find((el) => el.textContent === name)!;
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

describe("Arkiv (Story 4.3)", () => {
  it("flag off: notFound()", async () => {
    flags.archive = false;
    expect(() => act(() => root.render(<ArchivePage />))).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("the archived Notes sorted like Start, with no link; the h1 'Arkiv' focused; an empty polite status", async () => {
    await render([c, a, b], [note(HASH("x"), "Ikke arkivert", null)]);
    const h1 = container.querySelector("h1")!;
    expect(h1.textContent).toBe(t("title.archive"));
    expect(document.activeElement).toBe(h1);
    expect(titles()).toEqual(["A", "B", "C"]);
    expect(container.querySelector("a")).toBeNull();
    expect(status().textContent).toBe("");
  });

  it("Demo Mode on: only demo: Notes", async () => {
    settings.demoMode = true;
    await render([a, note(`demo:${HASH("d")}`, "Demo", null)]);
    expect(titles()).toEqual(["Demo"]);
  });

  it("empty: archive.empty under the h1", async () => {
    await render([]);
    expect(container.querySelector("h1")?.textContent).toBe(t("title.archive"));
    expect(container.textContent).toContain(t("archive.empty"));
    expect(rows()).toHaveLength(0);
  });

  it("restore: middle → next 'Gjenopprett', last → previous, only → h1 and archive.empty; restore.done announced", async () => {
    await render([a, b, c]);
    await act(async () => restoreButton("B").click());
    expect(setArchived).toHaveBeenCalledWith(b.noteHash, false);
    expect(titles()).toEqual(["A", "C"]);
    expect(document.activeElement).toBe(restoreButton("C"));
    expect(status().textContent).toBe("B er gjenopprettet.");
    await act(async () => restoreButton("C").click());
    expect(document.activeElement).toBe(restoreButton("A"));
    await act(async () => restoreButton("A").click());
    expect(document.activeElement).toBe(container.querySelector("h1"));
    expect(container.textContent).toContain(t("archive.empty"));
  });

  it("a failed restore: the row stays, nothing announced", async () => {
    setArchived.mockResolvedValue({ ok: false, code: "err.generation" });
    await render([a, b]);
    await act(async () => restoreButton("A").click());
    expect(titles()).toEqual(["A", "B"]);
    expect(status().textContent).toBe("");
  });

  it("delete, warning on: the dialog, focus on 'Avbryt'; Esc cancels, nothing deleted, focus back on the trigger", async () => {
    await render([a, b]);
    const trigger = deleteButton("A");
    trigger.focus();
    await act(async () => trigger.click());
    expect(dialog()).not.toBeNull();
    expect(document.activeElement).toBe(dialogButton(t("delete.cancel")));
    await act(async () => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    await settle();
    expect(dialog()).toBeNull();
    expect(deleteNote).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
  });

  it("'Ikke spør igjen' + 'Slett': deleted, the warning stored off, delete.done, focus on the next 'Gjenopprett'", async () => {
    await render([a, b]);
    await act(async () => deleteButton("A").click());
    await act(async () => dialog()!.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
    await act(async () => dialogButton(t("delete.submit")).click());
    await settle();
    expect(setDeleteWarning).toHaveBeenCalledWith(false);
    expect(deleteNote).toHaveBeenCalledWith(a.noteHash);
    expect(dialog()).toBeNull();
    expect(titles()).toEqual(["B"]);
    expect(status().textContent).toBe("A er slettet.");
    expect(document.activeElement).toBe(restoreButton("B"));
  });

  it("'Slett' without the checkbox: deleted, the setting untouched; the last row → the h1", async () => {
    await render([a]);
    await act(async () => deleteButton("A").click());
    await act(async () => dialogButton(t("delete.submit")).click());
    await settle();
    expect(setDeleteWarning).not.toHaveBeenCalled();
    expect(rows()).toHaveLength(0);
    expect(document.activeElement).toBe(container.querySelector("h1"));
  });

  it("'Ikke spør igjen' + 'Slett' and a failed delete: the warning stays on, the row stays", async () => {
    deleteNote.mockResolvedValue({ ok: false, code: "err.generation" });
    await render([a, b]);
    await act(async () => deleteButton("A").click());
    await act(async () => dialog()!.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
    await act(async () => dialogButton(t("delete.submit")).click());
    await settle();
    expect(deleteNote).toHaveBeenCalledWith(a.noteHash);
    expect(setDeleteWarning).not.toHaveBeenCalled();
    expect(titles()).toEqual(["A", "B"]);
  });

  it("warning off, a failed delete: focus stays on the trigger, and a later render does not move it", async () => {
    settings.deleteWarning = false;
    deleteNote.mockResolvedValue({ ok: false, code: "err.generation" });
    await render([a, b]);
    const trigger = deleteButton("A");
    await act(async () => trigger.click());
    expect(document.activeElement).toBe(trigger);
    // A later, unrelated render must not pull focus back to the trigger (no stale target queued).
    const h1 = container.querySelector<HTMLElement>("h1")!;
    h1.focus();
    await act(async () => root.render(<ArchivePage />));
    expect(document.activeElement).toBe(h1);
  });

  it("delete, warning off: deleted at once, no dialog", async () => {
    settings.deleteWarning = false;
    await render([a, b]);
    await act(async () => deleteButton("B").click());
    expect(dialog()).toBeNull();
    expect(deleteNote).toHaveBeenCalledWith(b.noteHash);
    expect(titles()).toEqual(["A"]);
    expect(status().textContent).toBe("B er slettet.");
    expect(document.activeElement).toBe(restoreButton("A"));
  });

  it("a failed delete (a newer record): the row stays, nothing announced, focus back on the trigger", async () => {
    deleteNote.mockResolvedValue({ ok: false, code: "err.generation" });
    await render([a, b]);
    const trigger = deleteButton("A");
    await act(async () => trigger.click());
    await act(async () => dialogButton(t("delete.submit")).click());
    await settle();
    expect(titles()).toEqual(["A", "B"]);
    expect(status().textContent).toBe("");
    expect(document.activeElement).toBe(trigger);
  });
});
