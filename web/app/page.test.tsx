// @vitest-environment happy-dom
// Story 3.1: Start ('Dine notater'). With stored Notes: h1 "Dine notater", the rows in order with their
// links, `title` and meta line, then the 'Legg til et notat' h2. Without Notes (or a failed read): the
// start.empty state and no h2. Nothing renders before the read settles. Storage and the settings are stubbed.
// Story 3.2: the row meta adds the Readiness Score and the gap note (only when > 0); without a readable
// Study Set, or with zero eligible concepts, the meta is the label alone.
// Story 3.3: a supplied file is looked up before the gate; a hit pushes Notatoversikt with no Genererer.
// Story 3.4: pasted text takes the same path; its errors show under the text area only.
// Story 3.7: `storage.reset` after the list read reset a Note; `storage.warning` once after the Consent decision.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canSend } from "../core/gate";
import { t } from "../i18n/messages";
import type { NoteList, NoteListEntry, NoteRecord, StorageResult } from "../storage/db";

const listNotes = vi.fn<() => Promise<StorageResult<NoteList>>>();
const reopenStoredNote = vi.fn<(noteKey: string, cacheKey: string | null) => Promise<StorageResult<boolean>>>();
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
}));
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
      ? { ok: true, value: { reset, entries: result.value.map((v) => ("note" in v ? v : { note: v, concepts: null, progress: [] })) } }
      : result,
  );
  await act(async () => root.render(<StartPage />));
}

const rows = () => [...container.querySelectorAll("ul > li")];

describe("Start ('Dine notater', Story 3.1)", () => {
  it("renders nothing until the list read settles", async () => {
    let settle: (r: StorageResult<NoteList>) => void = () => {};
    listNotes.mockReturnValue(new Promise((resolve) => (settle = resolve)));
    await act(async () => root.render(<StartPage />));
    expect(container.innerHTML).toBe("");
    await act(async () => settle({ ok: true, value: { entries: [], reset: [] } }));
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
    // One Tab stop per row: the link is the row's only control, and the meta line is outside it.
    expect(rows().every((li) => li.querySelectorAll("a, button, input, select").length === 1)).toBe(true);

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
    expect(rows().map((li) => li.textContent)).toEqual(["LiveIkke øvd ennå"]);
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
    // Still one Tab stop per row: the score is text.
    expect(rows().every((li) => li.querySelectorAll("a, button, input, select").length === 1)).toBe(true);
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
