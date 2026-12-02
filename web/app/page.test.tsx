// @vitest-environment happy-dom
// Story 3.1: Start ('Dine notater'). With stored Notes: h1 "Dine notater", the rows in order with their
// links, `title` and meta line, then the 'Legg til et notat' h2. Without Notes (or a failed read): the
// start.empty state and no h2. Nothing renders before the read settles. Storage and the settings are stubbed.
// Story 3.2: the row meta adds the Readiness Score and the gap note (only when > 0); without a readable
// Study Set, or with zero eligible concepts, the meta is the label alone.
// Story 3.3: a supplied file is looked up before the gate; a hit pushes Notatoversikt with no Genererer.
// Story 3.4: pasted text takes the same path; its errors show under the text area only.
// Story 3.7: `storage.reset` after the list read reset a Note; `storage.warning` once after the Consent decision.
// Story 4.3: behind features.archive, 'Arkiver' per row, the archive toast with 'Angre' / 'Vis arkiv', focus
// after an archive, and the 'Arkiv' link; with the flag off none of them exists.
// Story 4.2: behind features.importance, the importance select per row, the importance-first order, the
// re-sort after a stored change (focus kept, `importance.changed` announced); with the flag off neither.
// Epic-4 retro item 23 (F4): one in-flight guard per row for archive, 'Angre' and the level; 'Angre' shows the
// level stored at restore time; no `importance.changed` for a row that is no longer listed.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canSend } from "../core/gate";
import { t } from "../i18n/messages";
import type { FeatureName } from "../features";
import type { NoteList, NoteListEntry, NoteRecord, StorageResult } from "../storage/db";

const listNotes = vi.fn<() => Promise<StorageResult<NoteList>>>();
const reopenStoredNote = vi.fn<(noteKey: string, cacheKey: string | null) => Promise<StorageResult<boolean>>>();
const setArchived = vi.fn<(noteHash: string, archived: boolean) => Promise<StorageResult<NoteRecord>>>();
const setImportanceLevel = vi.fn<(noteHash: string, level: number) => Promise<StorageResult<void>>>();
const settings: { consent?: "accepted" | "declined"; demoMode?: boolean; storageWarningShown?: boolean } = { consent: "accepted" };
const markStorageWarningShown = vi.fn();
const STATUS = { keyConfigured: true, model: "m", provider: "OpenRouter", promptVersion: "2" };
const waitForStatus = vi.fn<() => Promise<typeof STATUS | null>>();
/** `useAppSettings().status`: null until /api/status has answered. */
let appStatus: typeof STATUS | null = null;
const push = vi.fn();
const currentSendMode = vi.fn<() => "live" | "demo">();
const checkSendGate = vi.fn();
const extractInWorker = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../storage/db", () => ({
  listNotes: () => listNotes(),
  reopenStoredNote: (noteKey: string, cacheKey: string | null) => reopenStoredNote(noteKey, cacheKey),
  setArchived: (noteHash: string, archived: boolean) => setArchived(noteHash, archived),
  setImportanceLevel: (noteHash: string, level: number) => setImportanceLevel(noteHash, level),
}));
const shipped = (await vi.importActual<typeof import("../features")>("../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../features", () => ({ features: flags }));
// The gate reads the stubbed `settings` (as api/studySet reads the stored ones): real Consent, real canSend.
vi.mock("../api/studySet", () => ({
  currentSendMode: () => currentSendMode(),
  gateNeedsStatus: () => currentSendMode() === "live" && settings.consent === "accepted",
  checkSendGate: (status: typeof STATUS | null) => checkSendGate(status),
}));
vi.mock("../components/AppSettings/AppSettings", () => ({
  DEMO_PATH: "/demo",
  useAppSettings: () => ({ settings, status: appStatus, waitForStatus, provider: "OpenRouter", openConsent: vi.fn(), markStorageWarningShown }),
}));
vi.mock("../extract/client", () => ({ checkFile: () => null, extractInWorker: (file: File) => extractInWorker(file) }));
/** The props of the last Genererer render (Story 3.4 checks the pasted Note it gets). */
const generatingProps = vi.fn();
vi.mock("../components/Generating/Generating", () => ({
  Generating: (props: unknown) => {
    generatingProps(props);
    return <p id="generating-stub" />;
  },
}));

const { default: StartPage } = await import("./page");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HASH = (c: string) => c.repeat(64);
const note = (noteHash: string, title: string, lastPractisedAt: string | null): NoteRecord => ({
  schemaVersion: 1,
  noteHash,
  title,
  sourceType: "md",
  wordCount: 200,
  passages: [],
  normalizationVersion: 1,
  currentCacheKey: `${noteHash}:2:m`,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt,
});
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  delete settings.demoMode;
  settings.consent = "accepted";
  // Story 3.7: the warning was shown on an earlier visit, unless a test says otherwise.
  settings.storageWarningShown = true;
  markStorageWarningShown.mockReset();
  appStatus = null;
  Object.assign(flags, shipped);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  listNotes.mockReset();
});

/** Notes without a readable Study Set (Story 3.1 shape), or full entries (Story 3.2). */
async function render(result: StorageResult<(NoteRecord | NoteListEntry)[]>, reset: string[] = []) {
  listNotes.mockResolvedValue(
    result.ok
      ? { ok: true, value: { reset, archived: [], entries: result.value.map((v) => ("note" in v ? v : { note: v, concepts: null, progress: [] })) } }
      : result,
  );
  await act(async () => root.render(<StartPage />));
}

const rows = () => [...container.querySelectorAll("ul > li")];

/**
 * `setArchived` as stored: ok with the written Note (one of `notes`), its level from `levels` when given, else
 * the Note's own.
 */
function storedArchive(notes: NoteRecord[], levels: Record<string, number> = {}) {
  return async (noteHash: string, archived: boolean): Promise<StorageResult<NoteRecord>> => {
    const stored = notes.find((n) => n.noteHash === noteHash) ?? note(noteHash, "", null);
    return { ok: true, value: { ...stored, archived, importanceLevel: levels[noteHash] ?? stored.importanceLevel } };
  };
}

describe("Start ('Dine notater', Story 3.1)", () => {
  it("renders nothing until the list read settles", async () => {
    let settle: (r: StorageResult<NoteList>) => void = () => {};
    listNotes.mockReturnValue(new Promise((resolve) => (settle = resolve)));
    await act(async () => root.render(<StartPage />));
    expect(container.innerHTML).toBe("");
    await act(async () => settle({ ok: true, value: { entries: [], archived: [], reset: [] } }));
    expect(container.querySelector("h1")?.textContent).toBe(t("start.empty"));
  });

  it("lists the rows newest first, never practised last; each title a link with its full title; then the h2", async () => {
    const a = note(HASH("a"), "A forelesning", daysAgo(1));
    const b = note(HASH("b"), "B forelesning med en svært lang tittel som kuttes med ellipse på smale skjermer", daysAgo(0));
    const c = note(HASH("c"), "C forelesning", null);
    const d = note(HASH("d"), "D forelesning", daysAgo(4));
    await render({ ok: true, value: [c, a, d, b] });

    const h1 = container.querySelector("h1")!;
    expect(h1.textContent).toBe(t("title.notes"));
    expect(document.activeElement).toBe(h1);
    expect(rows().map((li) => li.querySelector("a")?.textContent)).toEqual([b.title, a.title, d.title, c.title]);
    expect(rows().map((li) => li.querySelector("p")?.textContent)).toEqual([
      "Sist øvd i dag",
      "Sist øvd i går",
      "Sist øvd for 4 dager siden",
      "Ikke øvd ennå",
    ]);
    const link = rows()[0].querySelector("a")!;
    expect(link.getAttribute("href")).toBe(`/notat/${b.noteHash}`);
    expect(link.getAttribute("title")).toBe(b.title);
    // One link per row, the meta line outside it; the other Tab stops: the importance select (Story 4.2) and
    // 'Arkiver' (Story 4.3), each with its flag on.
    const controls = 1 + Number(flags.archive) + Number(flags.importance);
    expect(rows().every((li) => li.querySelectorAll("a").length === 1)).toBe(true);
    expect(rows().every((li) => li.querySelectorAll("a, button, input, select").length === controls)).toBe(true);

    const h2 = container.querySelector("h2")!;
    expect(h2.textContent).toBe(t("start.add"));
    // The drop zone sits under the h2.
    expect(h2.compareDocumentPosition(container.querySelector("input[type=file]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector("ul")!.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Demo Mode on: only demo: Notes; off: only live Notes", async () => {
    const live = note(HASH("a"), "Live", null);
    const demo = note(`demo:${HASH("b")}`, "Demo", null);
    await render({ ok: true, value: [live, demo] });
    expect(rows().map((li) => li.firstElementChild?.textContent)).toEqual(["LiveIkke øvd ennå"]);
    act(() => root.unmount());
    root = createRoot(container);
    settings.demoMode = true;
    await render({ ok: true, value: [live, demo] });
    expect(rows().map((li) => li.querySelector("a")?.getAttribute("href"))).toEqual([`/notat/demo:${HASH("b")}`]);
  });

  it("no Notes of the current mode: the start.empty state, no h2", async () => {
    await render({ ok: true, value: [note(`demo:${HASH("b")}`, "Demo", null)] });
    expect(container.querySelector("h1")?.textContent).toBe(t("start.empty"));
    expect(container.querySelector("h2")).toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it("a failed list read shows the empty state", async () => {
    await render({ ok: false, code: "err.generation" });
    expect(container.querySelector("h1")?.textContent).toBe(t("start.empty"));
    expect(container.querySelector("h2")).toBeNull();
    expect(container.querySelector("input[type=file]")).not.toBeNull();
  });
});

describe("Note row Readiness (Story 3.2)", () => {
  const covered = (id: string) => ({ id, covered: true });
  const gap = (id: string) => ({ id, covered: false });
  const meta = () => rows().map((li) => li.querySelector("p")?.textContent);

  it("label · score · gap note; the gap note hidden at 0; label alone without a set or with zero eligible", async () => {
    const a = note(HASH("a"), "A", daysAgo(0));
    const b = note(HASH("b"), "B", daysAgo(1));
    const c = note(HASH("c"), "C", daysAgo(2));
    const d = note(HASH("d"), "D", daysAgo(3));
    const e = note(HASH("e"), "E", daysAgo(4));
    await render({
      ok: true,
      value: [
        { note: a, concepts: [covered("k1"), covered("k2"), gap("x1"), gap("x2")], progress: [{ keyConceptId: "k1", state: "known" }] },
        { note: b, concepts: [covered("k1"), gap("x1")], progress: [] },
        { note: c, concepts: [covered("k1"), covered("k2"), covered("k3")], progress: [{ keyConceptId: "k1", state: "known" }, { keyConceptId: "k2", state: "known" }] },
        { note: d, concepts: null, progress: [{ keyConceptId: "k1", state: "known" }] },
        { note: e, concepts: [gap("x1")], progress: [] },
      ],
    });
    expect(meta()).toEqual([
      "Sist øvd i dag · Klar for eksamen 50 % · 2 begreper uten verifiserte elementer",
      "Sist øvd i går · Klar for eksamen 0 % · 1 begrep uten verifiserte elementer",
      "Sist øvd for 2 dager siden · Klar for eksamen 67 %",
      "Sist øvd for 3 dager siden",
      "Sist øvd for 4 dager siden",
    ]);
    expect(rows()[0].querySelector("strong")?.textContent).toBe("50 %");
    // The score is text: no Tab stop beyond the link (and the select and 'Arkiver' with their flags on).
    const controls = 1 + Number(flags.archive) + Number(flags.importance);
    expect(rows().every((li) => li.querySelectorAll("a, button, input, select").length === controls)).toBe(true);
  });
});

describe("cache lookup on a supplied file (Story 3.3)", () => {
  const H = HASH("f");
  const extracted = {
    ok: true,
    noteHash: H,
    note: { fileName: "nytt-navn.md", wordCount: 200, passages: [{ id: "p1", text: "x" }], encodingFallback: false, normalizationVersion: 1 },
  };

  beforeEach(() => {
    push.mockReset();
    reopenStoredNote.mockReset();
    waitForStatus.mockReset().mockResolvedValue(STATUS);
    currentSendMode.mockReset().mockReturnValue("live");
    checkSendGate.mockReset().mockImplementation((status: typeof STATUS | null) => canSend(settings, status, currentSendMode()));
    extractInWorker.mockReset().mockResolvedValue(extracted);
  });

  async function supply() {
    await render({ ok: true, value: [] });
    const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
    Object.defineProperty(input, "files", { configurable: true, value: [new File(["x"], "nytt-navn.md")] });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  const generating = () => container.querySelector("#generating-stub");

  it("live hit: looks up the status's cache key and pushes Notatoversikt; no gate, no Genererer, the drop zone stays busy", async () => {
    reopenStoredNote.mockResolvedValue({ ok: true, value: true });
    await supply();
    expect(reopenStoredNote).toHaveBeenCalledWith(H, `${H}:2:m`);
    expect(push).toHaveBeenCalledWith(`/notat/${H}`);
    expect(checkSendGate).not.toHaveBeenCalled();
    expect(generating()).toBeNull();
    expect(container.querySelector("input[type=file]")?.getAttribute("aria-disabled")).toBe("true");
  });

  it("Consent declined + hit (status already answered): opens without waiting for the status (nothing is sent)", async () => {
    settings.consent = "declined";
    appStatus = STATUS;
    reopenStoredNote.mockResolvedValue({ ok: true, value: true });
    await supply();
    expect(waitForStatus).not.toHaveBeenCalled();
    expect(reopenStoredNote).toHaveBeenCalledWith(H, `${H}:2:m`);
    expect(push).toHaveBeenCalledWith(`/notat/${H}`);
    expect(container.querySelector("[role=alert]")).toBeNull();
  });

  it("Consent declined, status not answered yet: no wait, no lookup, consent.declined at once, no push", async () => {
    settings.consent = "declined";
    waitForStatus.mockReturnValue(new Promise(() => {}));
    await supply();
    expect(waitForStatus).not.toHaveBeenCalled();
    expect(reopenStoredNote).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(checkSendGate).toHaveReturnedWith({ ok: false, code: "consent.declined" });
    expect(container.querySelector("#note-file-error")).not.toBeNull();
    expect(generating()).toBeNull();
  });

  it("miss: the gate with the same status, then Genererer", async () => {
    reopenStoredNote.mockResolvedValue({ ok: true, value: false });
    await supply();
    expect(checkSendGate).toHaveBeenCalledWith(STATUS);
    expect(push).not.toHaveBeenCalled();
    expect(generating()).not.toBeNull();
  });

  it("a storage failure in the lookup counts as a miss", async () => {
    reopenStoredNote.mockResolvedValue({ ok: false, code: "err.generation" });
    await supply();
    expect(push).not.toHaveBeenCalled();
    expect(generating()).not.toBeNull();
  });

  it("null status: no lookup; the gate decides as today", async () => {
    waitForStatus.mockResolvedValue(null);
    await supply();
    expect(reopenStoredNote).not.toHaveBeenCalled();
    expect(checkSendGate).toHaveBeenCalledWith(null);
    expect(container.querySelector("#note-file-error")?.textContent).toContain(t("err.noKey"));
    expect(generating()).toBeNull();
  });

  it("Demo Mode: the demo: key with any cache key, without waiting for the status", async () => {
    currentSendMode.mockReturnValue("demo");
    reopenStoredNote.mockResolvedValue({ ok: true, value: true });
    await supply();
    expect(waitForStatus).not.toHaveBeenCalled();
    expect(reopenStoredNote).toHaveBeenCalledWith(`demo:${H}`, null);
    expect(push).toHaveBeenCalledWith(`/notat/demo:${H}`);
  });
});

describe("Paste (Story 3.4)", () => {
  const words = (n: number) => Array.from({ length: n }, () => "ord").join(" ");
  const VALID = `Kapittel 3.   Normalformer\n\n${words(200)}.`;
  const TITLE = "Kapittel 3. Normalformer";

  beforeEach(() => {
    push.mockReset();
    reopenStoredNote.mockReset().mockResolvedValue({ ok: true, value: false });
    waitForStatus.mockReset().mockResolvedValue(STATUS);
    currentSendMode.mockReset().mockReturnValue("live");
    checkSendGate.mockReset().mockImplementation((status: typeof STATUS | null) => canSend(settings, status, currentSendMode()));
    extractInWorker.mockReset();
    generatingProps.mockReset();
  });

  const area = () => container.querySelector<HTMLTextAreaElement>("textarea#note-paste")!;
  const button = () => container.querySelector<HTMLButtonElement>(`button[data-variant="primary"]`)!;
  const fileInput = () => container.querySelector<HTMLInputElement>("input[type=file]")!;
  const generating = () => container.querySelector("#generating-stub");

  function type(text: string) {
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(area(), text);
      area().dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  async function paste(text: string, notes: NoteRecord[] = []) {
    await render({ ok: true, value: notes });
    type(text);
    await act(async () => button().click());
  }

  it("sits under the drop zone, labelled, in DOM (Tab) order: file input → text area → button; empty or not", async () => {
    for (const notes of [[], [note(HASH("a"), "A", null)]]) {
      act(() => root.unmount());
      root = createRoot(container);
      await render({ ok: true, value: notes });
      expect(container.querySelector("label[for=note-paste]")?.textContent).toBe(t("start.paste.label"));
      expect(button().textContent).toBe(t("start.paste.submit"));
      expect(fileInput().compareDocumentPosition(area()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(area().compareDocumentPosition(button()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("valid text: lookup miss, the gate, then Genererer with the pasted Note (title, sourceType paste)", async () => {
    await paste(VALID);
    expect(extractInWorker).not.toHaveBeenCalled();
    expect(reopenStoredNote).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f]{64}$/), expect.stringMatching(/:2:m$/));
    expect(checkSendGate).toHaveBeenCalledWith(STATUS);
    expect(generating()).not.toBeNull();
    const props = generatingProps.mock.lastCall![0] as { note: { title: string; sourceType: string; fileName: string }; meta: string };
    expect(props.note).toMatchObject({ title: TITLE, sourceType: "paste", fileName: TITLE });
    expect(props.meta).toBe(`${TITLE} · 203 ord · 2 avsnitt`);
  });

  it.each([
    ["whitespace only", "  ", "err.noText.paste"],
    ["10 words", words(10), "err.tooShort"],
    ["15 001 words", words(15_001), "err.tooLong"],
    // Epic-3 retro item 19 (F5): over MAX_PASTE_CHARS, rejected before any extraction runs.
    ["300 001 characters", "x".repeat(300_001), "err.tooLong"],
  ] as const)("%s: %s under the text area only, focused; text kept; no lookup, no request", async (_name, text, key) => {
    await paste(text);
    const error = container.querySelector<HTMLElement>("#note-paste-error")!;
    expect(error.textContent).toContain(t(key));
    expect(document.activeElement).toBe(error);
    expect(container.querySelector("#note-file-error")).toBeNull();
    expect(area().getAttribute("aria-invalid")).toBe("true");
    expect(area().getAttribute("aria-describedby")).toBe("note-paste-error");
    expect(fileInput().hasAttribute("aria-invalid")).toBe(false);
    expect(fileInput().hasAttribute("aria-describedby")).toBe(false);
    // The error sits right under the text area's button.
    expect(button().compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(area().value).toBe(text);
    expect(reopenStoredNote).not.toHaveBeenCalled();
    expect(generating()).toBeNull();
  });

  it("a file error then a paste error: the error moves under the text area and the file input is valid again", async () => {
    await render({ ok: true, value: [] });
    extractInWorker.mockResolvedValue({ ok: false, error: "err.tooShort" });
    Object.defineProperty(fileInput(), "files", { configurable: true, value: [new File(["x"], "kort.txt")] });
    await act(async () => {
      fileInput().dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(fileInput().getAttribute("aria-invalid")).toBe("true");
    type(words(10));
    await act(async () => button().click());
    expect(container.querySelector("#note-file-error")).toBeNull();
    expect(fileInput().hasAttribute("aria-invalid")).toBe(false);
    expect(container.querySelector("#note-paste-error")).not.toBeNull();
  });

  it("hit: pushes the stored Note with no gate and no Genererer; everything stays aria-disabled", async () => {
    reopenStoredNote.mockResolvedValue({ ok: true, value: true });
    await paste(VALID);
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/notat\/[0-9a-f]{64}$/));
    expect(checkSendGate).not.toHaveBeenCalled();
    expect(generating()).toBeNull();
    expect(area().getAttribute("aria-disabled")).toBe("true");
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(fileInput().getAttribute("aria-disabled")).toBe("true");
  });

  it("Consent declined: consent.declined under the text area, which is not marked invalid; text kept", async () => {
    settings.consent = "declined";
    await paste(VALID);
    const error = container.querySelector<HTMLElement>("#note-paste-error")!;
    expect(error.textContent).toContain("Du har ikke godtatt");
    expect(document.activeElement).toBe(error);
    expect(container.querySelector("#note-file-error")).toBeNull();
    expect(area().hasAttribute("aria-invalid")).toBe(false);
    expect(area().value).toBe(VALID);
    expect(generating()).toBeNull();
  });

  it("Demo Mode, lookup miss, Genererer rejects with err.demoOnly: the error under the text area, text kept", async () => {
    currentSendMode.mockReturnValue("demo");
    await paste(VALID);
    expect(generating()).not.toBeNull();
    const props = generatingProps.mock.lastCall![0] as { onRejected: (code: "err.demoOnly") => void };
    act(() => props.onRejected("err.demoOnly"));
    expect(generating()).toBeNull();
    const error = container.querySelector<HTMLElement>("#note-paste-error")!;
    expect(error.textContent).toContain(t("err.demoOnly"));
    expect(document.activeElement).toBe(error);
    expect(container.querySelector("#note-file-error")).toBeNull();
    expect(area().hasAttribute("aria-invalid")).toBe(false);
    expect(area().value).toBe(VALID);
  });

  it("no key: err.noKey under the text area", async () => {
    waitForStatus.mockResolvedValue(null);
    await paste(VALID);
    expect(container.querySelector("#note-paste-error")?.textContent).toContain(t("err.noKey"));
    expect(container.querySelector("#note-file-error")).toBeNull();
  });

  it("busy: text area, button and drop zone aria-disabled; a second submit and a file are ignored", async () => {
    waitForStatus.mockReturnValue(new Promise(() => {}));
    await paste(VALID);
    expect(area().getAttribute("aria-disabled")).toBe("true");
    expect(area().readOnly).toBe(true);
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(fileInput().getAttribute("aria-disabled")).toBe("true");
    await act(async () => button().click());
    expect(waitForStatus).toHaveBeenCalledTimes(1);
    Object.defineProperty(fileInput(), "files", { configurable: true, value: [new File(["x"], "notat.txt")] });
    await act(async () => {
      fileInput().dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(extractInWorker).not.toHaveBeenCalled();
  });
});

describe("storage notices (Story 3.7)", () => {
  const notices = () => [...container.querySelectorAll("main p, p")].map((p) => p.textContent);

  it("storage.warning on the first Start after the Consent decision: shown and marked once, no live region", async () => {
    delete settings.storageWarningShown;
    await render({ ok: true, value: [note(HASH("a"), "A", null)] });
    expect(notices()).toContain(t("storage.warning"));
    expect(markStorageWarningShown).toHaveBeenCalledTimes(1);
    const p = [...container.querySelectorAll("p")].find((el) => el.textContent === t("storage.warning"))!;
    expect(p.closest("[role=status], [aria-live]")).toBeNull();
    // Under the h1, before the rows.
    expect(container.querySelector("h1")!.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(p.compareDocumentPosition(container.querySelector("ul")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("not marked while the list read is pending (nothing of Start shows yet)", async () => {
    delete settings.storageWarningShown;
    listNotes.mockReturnValue(new Promise(() => {}));
    await act(async () => root.render(<StartPage />));
    expect(markStorageWarningShown).not.toHaveBeenCalled();
  });

  it("no warning once it has been shown, or before the Consent decision", async () => {
    await render({ ok: true, value: [] });
    expect(notices()).not.toContain(t("storage.warning"));
    act(() => root.unmount());
    root = createRoot(container);
    delete settings.storageWarningShown;
    delete settings.consent;
    await render({ ok: true, value: [] });
    expect(notices()).not.toContain(t("storage.warning"));
    expect(markStorageWarningShown).not.toHaveBeenCalled();
  });

  it("a decision made in the dialog over Start: accept shows the warning, decline does not", async () => {
    delete settings.storageWarningShown;
    delete settings.consent;
    await render({ ok: true, value: [] });
    settings.consent = "declined";
    await act(async () => root.render(<StartPage />));
    expect(notices()).not.toContain(t("storage.warning"));
    settings.consent = "accepted";
    await act(async () => root.render(<StartPage />));
    expect(notices()).toContain(t("storage.warning"));
    expect(markStorageWarningShown).toHaveBeenCalledTimes(1);
  });

  it("storage.reset when the list read reset a Note; the remaining rows still render", async () => {
    await render({ ok: true, value: [note(HASH("a"), "A", null)] }, [HASH("z")]);
    expect(notices()).toContain(t("storage.reset"));
    expect(rows()).toHaveLength(1);
  });

  it("storage.reset in the empty state too, under start.empty", async () => {
    await render({ ok: true, value: [] }, [HASH("y"), HASH("z")]);
    expect(container.querySelector("h1")?.textContent).toBe(t("start.empty"));
    expect(notices()).toContain(t("storage.reset"));
  });

  it("epic-3 retro item 17: only a reset in the current mode is announced", async () => {
    await render({ ok: true, value: [note(HASH("a"), "A", null)] }, [`demo:${HASH("z")}`]);
    expect(notices()).not.toContain(t("storage.reset"));
    act(() => root.unmount());
    root = createRoot(container);
    settings.demoMode = true;
    await render({ ok: true, value: [] }, [`demo:${HASH("z")}`, HASH("y")]);
    expect(notices()).toContain(t("storage.reset"));
  });

  it("no reset notice when nothing was reset", async () => {
    await render({ ok: true, value: [note(HASH("a"), "A", null)] });
    expect(notices()).not.toContain(t("storage.reset"));
  });
});

describe("archive (Story 4.3)", () => {
  const a = note(HASH("a"), "A", daysAgo(0));
  const b = note(HASH("b"), "B", daysAgo(1));
  const c = note(HASH("c"), "C", daysAgo(2));
  const archiveButton = (title: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="Arkiver ${title}"]`)!;
  const link = (n: NoteRecord) => container.querySelector<HTMLAnchorElement>(`a[href="/notat/${n.noteHash}"]`);
  // The toast is portalled to the body, after the page; the drop zone's Note meta status comes first.
  const status = () => [...document.querySelectorAll<HTMLElement>("[role=status]")].at(-1)!;
  const titles = () => rows().map((li) => li.querySelector("a")?.textContent);

  beforeEach(() => {
    flags.archive = true;
    setArchived.mockReset().mockImplementation(storedArchive([a, b, c]));
  });

  async function archive(title: string) {
    await act(async () => archiveButton(title).click());
  }

  it("each row: 'Arkiver' (archive.button) after the link, a sibling of it; the 'Arkiv' link at the bottom", async () => {
    await render({ ok: true, value: [a, b] });
    const button = archiveButton("A");
    expect(button).not.toBeNull();
    expect(button.closest("a")).toBeNull();
    expect(link(a)!.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    const arkiv = container.querySelector<HTMLAnchorElement>('a[href="/arkiv"]')!;
    expect(arkiv.textContent).toBe(t("archive.link"));
    expect(container.querySelector("section")!.compareDocumentPosition(arkiv) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status().textContent).toBe("");
  });

  it("archive the middle row: row gone, focus on the next title link, the toast names the Note with 'Angre' and 'Vis arkiv'", async () => {
    await render({ ok: true, value: [a, b, c] });
    await archive("B");
    expect(setArchived).toHaveBeenCalledWith(b.noteHash, true);
    expect(titles()).toEqual(["A", "C"]);
    expect(document.activeElement).toBe(link(c));
    expect(status().textContent).toContain(t("archive.toast").replace("{tittel}", "B"));
    expect(status().querySelector("button")?.textContent).toBe(t("archive.undo"));
    expect(status().querySelector("a")?.getAttribute("href")).toBe("/arkiv");
    expect(status().querySelector("a")?.textContent).toBe(t("archive.show"));
  });

  it("archive the last row: focus on the previous row; a second archive: the toast names the second Note", async () => {
    await render({ ok: true, value: [a, b, c] });
    await archive("C");
    expect(document.activeElement).toBe(link(b));
    await archive("A");
    expect(document.activeElement).toBe(link(b));
    expect(status().textContent).toContain("A er arkivert.");
    expect(status().textContent).not.toContain("C er arkivert.");
  });

  it("archive the only row: the empty state's h1 takes focus; the 'Arkiv' link and the toast stay", async () => {
    await render({ ok: true, value: [a] });
    await archive("A");
    const h1 = container.querySelector("h1")!;
    expect(h1.textContent).toBe(t("start.empty"));
    expect(document.activeElement).toBe(h1);
    expect(container.querySelector('a[href="/arkiv"]')).not.toBeNull();
    expect(status().textContent).toContain("A er arkivert.");
  });

  it("a failed write: the row stays, no toast", async () => {
    setArchived.mockResolvedValue({ ok: false, code: "err.generation" });
    await render({ ok: true, value: [a, b] });
    await archive("A");
    expect(titles()).toEqual(["A", "B"]);
    expect(status().textContent).toBe("");
  });

  it("'Angre': the Note back in its sorted place, its title focused, the toast replaced by restore.done", async () => {
    await render({ ok: true, value: [a, b, c] });
    await archive("A");
    await act(async () => status().querySelector("button")!.click());
    expect(setArchived).toHaveBeenLastCalledWith(a.noteHash, false);
    expect(titles()).toEqual(["A", "B", "C"]);
    expect(document.activeElement).toBe(link(a));
    expect(status().textContent).toBe("A er gjenopprettet.");
    expect(status().querySelector("button, a")).toBeNull();
  });

  it("a failed 'Angre': the row stays gone, the toast keeps archive.toast and 'Angre', no restore.done", async () => {
    await render({ ok: true, value: [a, b] });
    await archive("A");
    setArchived.mockResolvedValue({ ok: false, code: "err.generation" });
    await act(async () => status().querySelector("button")!.click());
    expect(setArchived).toHaveBeenLastCalledWith(a.noteHash, false);
    expect(titles()).toEqual(["B"]);
    expect(status().textContent).toContain("A er arkivert.");
    expect(status().querySelector("button")?.textContent).toBe(t("archive.undo"));
    expect(status().textContent).not.toContain("gjenopprettet");
  });

  it("Genererer clears the toast: back on Start, no old toast and no 'Angre'", async () => {
    reopenStoredNote.mockReset().mockResolvedValue({ ok: true, value: false });
    waitForStatus.mockReset().mockResolvedValue(STATUS);
    currentSendMode.mockReset().mockReturnValue("live");
    checkSendGate.mockReset().mockImplementation((s: typeof STATUS | null) => canSend(settings, s, currentSendMode()));
    extractInWorker.mockReset().mockResolvedValue({
      ok: true,
      noteHash: HASH("f"),
      note: { fileName: "ny.md", wordCount: 200, passages: [{ id: "p1", text: "x" }], encodingFallback: false, normalizationVersion: 1 },
    });
    generatingProps.mockReset();
    await render({ ok: true, value: [a, b] });
    await archive("A");
    const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
    Object.defineProperty(input, "files", { configurable: true, value: [new File(["x"], "ny.md")] });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelector("#generating-stub")).not.toBeNull();
    const props = generatingProps.mock.lastCall![0] as { onBack: () => void };
    act(() => props.onBack());
    expect(titles()).toEqual(["B"]);
    expect(status().textContent).toBe("");
    expect(status().querySelector("button")).toBeNull();
  });

  it("'Angre' after archiving the only row: back from the empty state, the title focused", async () => {
    await render({ ok: true, value: [a] });
    await archive("A");
    await act(async () => status().querySelector("button")!.click());
    expect(titles()).toEqual(["A"]);
    expect(document.activeElement).toBe(link(a));
  });

  it("flag off: no 'Arkiver', no toast region, no 'Arkiv' link", async () => {
    flags.archive = false;
    // Only the drop zone's Note meta status may remain, so the Story 4.2 region is left out here too.
    flags.importance = false;
    await render({ ok: true, value: [a, b] });
    expect(container.querySelector("button[aria-label^='Arkiver']")).toBeNull();
    expect(container.querySelector('a[href="/arkiv"]')).toBeNull();
    expect(document.querySelectorAll("[role=status]")).toHaveLength(1);
    act(() => root.unmount());
    root = createRoot(container);
    await render({ ok: true, value: [] });
    expect(container.querySelector('a[href="/arkiv"]')).toBeNull();
  });
});

describe("importance (Story 4.2)", () => {
  const withLevel = (n: NoteRecord, importanceLevel: number): NoteRecord => ({ ...n, importanceLevel });
  // A(2, today), B(1, 5 days), C(3, never), D(1, today) → D, B, A, C (spec I/O matrix). A and D share one
  // timestamp, so with the flag off they tie by title (A first) instead of by milliseconds.
  const today = daysAgo(0);
  const a = withLevel(note(HASH("a"), "A", today), 2);
  const b = withLevel(note(HASH("b"), "B", daysAgo(5)), 1);
  const c = withLevel(note(HASH("c"), "C", null), 3);
  const d = withLevel(note(HASH("d"), "D", today), 1);
  const titles = () => rows().map((li) => li.querySelector("a")?.textContent);
  const select = (n: NoteRecord) => container.querySelector<HTMLSelectElement>(`select[data-row-importance="${n.noteHash}"]`)!;
  const live = () => container.querySelector<HTMLElement>("[role=status].visually-hidden");

  beforeEach(() => {
    flags.importance = true;
    setImportanceLevel.mockReset().mockResolvedValue({ ok: true, value: undefined });
  });

  async function choose(n: NoteRecord, level: string) {
    await act(async () => {
      const el = select(n);
      el.focus();
      el.value = level;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  it("orders by level (1 first), then last practised; each row's select shows its level, named importance.name", async () => {
    await render({ ok: true, value: [a, b, c, d] });
    expect(titles()).toEqual(["D", "B", "A", "C"]);
    const el = select(c);
    expect(el.value).toBe("3");
    expect(el.getAttribute("aria-label")).toBe("Viktighet for C: 3 (1 er viktigst)");
    expect([...el.options].map((o) => o.textContent)).toEqual([t("importance.option.1"), t("importance.option.2"), t("importance.option.3")]);
    expect(el.closest("a")).toBeNull();
    const link = rows()[3]!.querySelector("a")!;
    expect(link.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(live()?.textContent).toBe("");
  });

  it("a stored change re-sorts at once, keeps focus on that Note's select and announces its new place", async () => {
    await render({ ok: true, value: [a, b, c, d] });
    await choose(c, "1");
    expect(setImportanceLevel).toHaveBeenCalledWith(c.noteHash, 1);
    // C(1, never) sorts after D and B (level 1, practised).
    expect(titles()).toEqual(["D", "B", "C", "A"]);
    expect(document.activeElement).toBe(select(c));
    expect(select(c).value).toBe("1");
    expect(live()?.textContent).toBe("C: viktighet 1, nå nummer 3 i listen.");
  });

  it("moving a Note down (its row node moves): focus stays on its select, the new place is announced", async () => {
    await render({ ok: true, value: [a, b, c, d] });
    await choose(d, "3");
    expect(titles()).toEqual(["B", "A", "D", "C"]);
    expect(document.activeElement).toBe(select(d));
    expect(live()?.textContent).toBe("D: viktighet 3, nå nummer 3 i listen.");
  });

  it("with an archive toast showing, a level change leaves the toast and its 'Angre' alone", async () => {
    flags.archive = true;
    setArchived.mockReset().mockImplementation(storedArchive([a, b, c, d]));
    await render({ ok: true, value: [a, b, c, d] });
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Arkiver A"]')!.click());
    const toast = () => document.querySelector<HTMLElement>("[data-toast]")!;
    expect(toast().textContent).toContain("A er arkivert.");
    await choose(c, "1");
    expect(titles()).toEqual(["D", "B", "C"]);
    expect(toast().textContent).toContain("A er arkivert.");
    expect(toast().querySelector("button")?.textContent).toBe(t("archive.undo"));
  });

  it("an archive of another row that lands while the level write is pending is kept", async () => {
    flags.archive = true;
    setArchived.mockReset().mockImplementation(storedArchive([a, b, c, d]));
    let finish: (r: StorageResult<void>) => void = () => {};
    setImportanceLevel.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render({ ok: true, value: [a, b, c, d] });
    await choose(c, "1");
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Arkiver A"]')!.click());
    await act(async () => finish({ ok: true, value: undefined }));
    expect(titles()).toEqual(["D", "B", "C"]);
    expect(live()?.textContent).toBe("C: viktighet 1, nå nummer 3 i listen.");
  });

  it("F4: 'Arkiver' on the row whose level write is pending does nothing; the level change is announced", async () => {
    flags.archive = true;
    setArchived.mockReset().mockImplementation(storedArchive([a, b, c, d]));
    let finish: (r: StorageResult<void>) => void = () => {};
    setImportanceLevel.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render({ ok: true, value: [a, b, c, d] });
    await choose(c, "1");
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Arkiver C"]')!.click());
    expect(setArchived).not.toHaveBeenCalled();
    await act(async () => finish({ ok: true, value: undefined }));
    expect(titles()).toEqual(["D", "B", "C", "A"]);
    expect(live()?.textContent).toBe("C: viktighet 1, nå nummer 3 i listen.");
    expect(document.querySelector("[data-toast]")?.textContent ?? "").not.toContain("C er arkivert.");
  });

  it("F4: a level change on the row whose archive is pending does nothing; the archive goes through", async () => {
    flags.archive = true;
    let finish: (r: StorageResult<NoteRecord>) => void = () => {};
    setArchived.mockReset().mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render({ ok: true, value: [a, b, c, d] });
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Arkiver C"]')!.click());
    await choose(c, "1");
    expect(setImportanceLevel).not.toHaveBeenCalled();
    await act(async () => finish({ ok: true, value: { ...c, schemaVersion: 1, archived: true } }));
    expect(titles()).toEqual(["D", "B", "A"]);
    expect(live()?.textContent).toBe("");
  });

  it("F4: two level writes on different rows both go through", async () => {
    const finishers: ((r: StorageResult<void>) => void)[] = [];
    setImportanceLevel.mockImplementation(() => new Promise((resolve) => finishers.push(resolve)));
    await render({ ok: true, value: [a, b, c, d] });
    await choose(c, "1");
    await choose(a, "3");
    expect(setImportanceLevel).toHaveBeenCalledTimes(2);
    await act(async () => finishers.forEach((finish) => finish({ ok: true, value: undefined })));
    expect(titles()).toEqual(["D", "B", "C", "A"]);
    // Both writes resolved before a re-render: A's place counts C's new level too.
    expect(live()?.textContent).toBe("A: viktighet 3, nå nummer 4 i listen.");
  });

  it("F4: no importance.changed when the row is no longer listed after the write", async () => {
    const demo = withLevel(note(`demo:${HASH("e")}`, "Demo", null), 2);
    let finish: (r: StorageResult<void>) => void = () => {};
    setImportanceLevel.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render({ ok: true, value: [a, b, c, d, demo] });
    await choose(c, "1");
    // Demo Mode switched on meanwhile: only demo: Notes are shown, so C is no longer listed; the demo row is,
    // so the list and its status region stay mounted.
    settings.demoMode = true;
    await act(async () => finish({ ok: true, value: undefined }));
    expect(titles()).toEqual(["Demo"]);
    expect(live()).not.toBeNull();
    expect(live()!.textContent).toBe("");
  });

  it("F4: 'Angre' puts the row back with the level stored at restore time", async () => {
    flags.archive = true;
    setArchived.mockReset().mockImplementation(storedArchive([a, b, c, d], { [c.noteHash]: 1 }));
    await render({ ok: true, value: [a, b, c, d] });
    await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Arkiver C"]')!.click());
    expect(titles()).toEqual(["D", "B", "A"]);
    await act(async () => document.querySelector<HTMLElement>("[data-toast]")!.querySelector("button")!.click());
    // Stored level 1 (set elsewhere while archived), not the 3 captured at archive time.
    expect(titles()).toEqual(["D", "B", "C", "A"]);
    expect(select(c).value).toBe("1");
    expect(document.activeElement).toBe(container.querySelector(`a[href="/notat/${c.noteHash}"]`));
  });

  it("a failed write: order, level and announcement unchanged", async () => {
    setImportanceLevel.mockResolvedValue({ ok: false, error: "failed" } as never);
    await render({ ok: true, value: [a, b, c, d] });
    await choose(c, "1");
    expect(titles()).toEqual(["D", "B", "A", "C"]);
    expect(select(c).value).toBe("3");
    expect(live()?.textContent).toBe("");
  });

  it("flag off: no select, no importance status, order by last practised only", async () => {
    flags.importance = false;
    await render({ ok: true, value: [a, b, c, d] });
    expect(container.querySelector("select")).toBeNull();
    expect(container.querySelector("[role=status].visually-hidden")).toBeNull();
    expect(titles()).toEqual(["A", "D", "B", "C"]);
  });
});
