// @vitest-environment happy-dom
// Story 4.5: Innstillinger › Lagring with export and import. With features.exportImport off, the section is
// storage.warning alone (Story 3.7). On: the Note picker (non-Demo Notes: the non-archived ones, then the
// archived ones (epic-4 retro item 23, D-41), each group in 'Dine notater' order), 'Eksporter' (a download named
// after the title), export.empty without Notes, 'Importer fil', and the polite status (import.done /
// import.invalid). Storage and the download are stubbed; the file checks are real.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildExport } from "../../core/exportFile";
import type { FeatureName } from "../../features";
import { format, t } from "../../i18n/messages";
import type { NoteExport, NoteRecord } from "../../storage/db";

const listNotes = vi.fn();
const exportNote = vi.fn();
const importNote = vi.fn();
const parseImportFile = vi.fn();
vi.mock("../../storage/db", () => ({ listNotes, exportNote, importNote, parseImportFile }));
const downloadFile = vi.fn();
vi.mock("./download", () => ({ downloadFile }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { StorageSettings } = await import("./StorageSettings");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const note = (noteHash: string, title: string, lastPractisedAt: string | null): NoteRecord => ({
  schemaVersion: 1,
  noteHash,
  title,
  sourceType: "md",
  wordCount: 1,
  passages: [{ id: "p1", text: "Tekst." }],
  normalizationVersion: 1,
  currentCacheKey: `${noteHash}:2:m`,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt,
});
const OLD = note("a".repeat(64), "Eldre", "2026-11-01T10:00:00.000Z");
const NEW = note("b".repeat(64), "Nyere", "2026-12-01T10:00:00.000Z");
const DEMO = note(`demo:${"c".repeat(64)}`, "Demo", "2026-12-02T10:00:00.000Z");

const listed = (notes: NoteRecord[]) => notes.map((n) => ({ note: n, concepts: [], progress: [] }));
const entries = (notes: NoteRecord[], archived: NoteRecord[] = []) => ({
  ok: true,
  value: { entries: listed(notes), archived: listed(archived), reset: [] },
});
const ARCHIVED_OLD = { ...note("d".repeat(64), "Arkivert eldre", "2026-10-01T10:00:00.000Z"), archived: true };
const ARCHIVED_NEW = { ...note("e".repeat(64), "Arkivert nyere", "2026-11-15T10:00:00.000Z"), archived: true };
const EXPORT: NoteExport = {
  note: NEW,
  studySet: { schemaVersion: 1, noteHash: NEW.noteHash, cacheKey: NEW.currentCacheKey, model: "m", promptVersion: "2", language: "nb", summaryPoints: [], concepts: [] },
  conceptProgress: [],
  rounds: [],
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  Object.assign(flags, shipped);
  for (const fn of [listNotes, exportNote, importNote, parseImportFile, downloadFile]) fn.mockReset();
  listNotes.mockResolvedValue(entries([OLD, DEMO, NEW]));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function render() {
  await act(async () => root.render(<StorageSettings />));
}

const section = () => container.querySelector("section")!;
const select = () => container.querySelector("select");
const button = (name: string) => [...container.querySelectorAll("button")].find((b) => b.textContent === name) ?? null;
const status = () => container.querySelector("[role=status]");
const fileInput = () => container.querySelector<HTMLInputElement>("input[type=file]")!;

async function choose(text: string) {
  const file = new File([text], "eksport.json", { type: "application/json" });
  const input = fileInput();
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  // file.text() and the stubbed writes settle on later ticks.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("StorageSettings (Story 3.7)", () => {
  it("the h2 labels the section and storage.warning is shown", async () => {
    await render();
    const h2 = section().querySelector("h2")!;
    expect(h2.textContent).toBe(t("settings.storage.h2"));
    expect(section().getAttribute("aria-labelledby")).toBe(h2.id);
    expect(section().querySelector("p")?.textContent).toBe(t("storage.warning"));
  });
});

describe("StorageSettings export and import (Story 4.5)", () => {
  it("flag off: only storage.warning, no control and no storage read", async () => {
    flags.exportImport = false;
    await render();
    expect(section().querySelectorAll("select, button, input").length).toBe(0);
    expect(section().querySelectorAll("p").length).toBe(1);
    expect(listNotes).not.toHaveBeenCalled();
  });

  describe("flag on", () => {
    beforeEach(() => {
      flags.exportImport = true;
    });

    it("the picker lists the non-Demo Notes in 'Dine notater' order, labelled 'Notat'; then 'Eksporter' and 'Importer fil'", async () => {
      await render();
      const picker = select()!;
      expect([...picker.options].map((o) => o.textContent)).toEqual(["Nyere", "Eldre"]);
      expect(container.querySelector(`label[for="${picker.id}"]`)?.textContent).toBe(t("export.note.name"));
      const controls = [...section().querySelectorAll("select, button")].map((el) => (el.tagName === "SELECT" ? "select" : el.textContent));
      expect(controls).toEqual(["select", t("export.button"), t("import.button")]);
      expect(status()?.getAttribute("aria-live")).toBe("polite");
      expect(status()?.textContent).toBe("");
    });

    it("archived Notes are listed after the others, each group in 'Dine notater' order (D-41)", async () => {
      const ARCHIVED_DEMO = { ...DEMO, archived: true };
      listNotes.mockResolvedValue(entries([OLD, DEMO, NEW], [ARCHIVED_OLD, ARCHIVED_DEMO, ARCHIVED_NEW]));
      await render();
      expect([...select()!.options].map((o) => o.textContent)).toEqual(["Nyere", "Eldre", "Arkivert nyere", "Arkivert eldre"]);
    });

    it("only archived Notes: the picker lists them and 'Eksporter' exports the chosen one", async () => {
      listNotes.mockResolvedValue(entries([], [ARCHIVED_OLD]));
      exportNote.mockResolvedValue({ ok: true, value: { ...EXPORT, note: ARCHIVED_OLD } });
      await render();
      expect([...select()!.options].map((o) => o.textContent)).toEqual(["Arkivert eldre"]);
      await act(async () => button(t("export.button"))!.click());
      expect(exportNote).toHaveBeenCalledWith(ARCHIVED_OLD.noteHash);
      expect(downloadFile.mock.calls[0][0]).toBe("Arkivert eldre.json");
    });

    it("no Notes: export.empty in place of the picker and 'Eksporter'; import still offered", async () => {
      listNotes.mockResolvedValue(entries([DEMO]));
      await render();
      expect(select()).toBeNull();
      expect(button(t("export.button"))).toBeNull();
      expect(section().textContent).toContain(t("export.empty"));
      expect(button(t("import.button"))).not.toBeNull();
    });

    it("'Eksporter' downloads the chosen Note as <title>.json with the torsa-export content", async () => {
      exportNote.mockResolvedValue({ ok: true, value: { ...EXPORT, note: { ...NEW, title: "Uke 3: SQL/joins" } } });
      await render();
      await act(async () => button(t("export.button"))!.click());
      expect(exportNote).toHaveBeenCalledWith(NEW.noteHash);
      expect(downloadFile).toHaveBeenCalledTimes(1);
      const [name, text] = downloadFile.mock.calls[0];
      expect(name).toBe("Uke 3_ SQL_joins.json");
      expect(JSON.parse(text)).toEqual(buildExport({ ...EXPORT, note: { ...NEW, title: "Uke 3: SQL/joins" } }));
    });

    it("picking another Note exports that one", async () => {
      exportNote.mockResolvedValue({ ok: true, value: { ...EXPORT, note: OLD } });
      await render();
      await act(async () => {
        const picker = select()!;
        picker.value = OLD.noteHash;
        picker.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await act(async () => button(t("export.button"))!.click());
      expect(exportNote).toHaveBeenCalledWith(OLD.noteHash);
      expect(downloadFile.mock.calls[0][0]).toBe("Eldre.json");
    });

    it("'Importer fil' opens the file chooser", async () => {
      await render();
      const click = vi.spyOn(fileInput(), "click").mockImplementation(() => {});
      act(() => button(t("import.button"))!.click());
      expect(click).toHaveBeenCalledTimes(1);
      expect(fileInput().hidden).toBe(true);
    });

    it("a valid file: written, import.done announced with its title, and the picker re-read", async () => {
      parseImportFile.mockReturnValue({ ok: true, records: EXPORT });
      importNote.mockResolvedValue({ ok: true, value: undefined });
      await render();
      expect(listNotes).toHaveBeenCalledTimes(1);
      await choose("{}");
      expect(parseImportFile).toHaveBeenCalledWith("{}");
      expect(importNote).toHaveBeenCalledWith(EXPORT);
      expect(status()?.textContent).toBe(format("import.done", { tittel: NEW.title }));
      expect(listNotes).toHaveBeenCalledTimes(2);
    });

    it("an invalid file: import.invalid and nothing written", async () => {
      parseImportFile.mockReturnValue({ ok: false });
      await render();
      await choose("ikke json");
      expect(importNote).not.toHaveBeenCalled();
      expect(status()?.textContent).toBe(t("import.invalid"));
    });

    it("the write fails: import.invalid", async () => {
      parseImportFile.mockReturnValue({ ok: true, records: EXPORT });
      importNote.mockResolvedValue({ ok: false, code: "err.generation" });
      await render();
      await choose("{}");
      expect(status()?.textContent).toBe(t("import.invalid"));
    });

    it("the real checks: random bytes are import.invalid", async () => {
      const actual = await vi.importActual<typeof import("../../storage/db")>("../../storage/db");
      parseImportFile.mockImplementation(actual.parseImportFile);
      await render();
      await choose(String.fromCharCode(0, 255, 17, 200));
      expect(importNote).not.toHaveBeenCalled();
      expect(status()?.textContent).toBe(t("import.invalid"));
    });
  });
});
