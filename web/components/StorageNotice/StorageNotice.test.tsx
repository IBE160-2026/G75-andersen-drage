// @vitest-environment happy-dom
// Story 3.7: the storage strip. An empty status region while storage works; `storage.unavailable` in it
// once storage/ switches to memory (also mid-session); storage is checked once on mount. No controls.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../../i18n/messages";

let unavailable = false;
const listeners = new Set<() => void>();
const checkStorage = vi.fn(async () => ({ ok: true as const, value: undefined }));
vi.mock("../../storage/db", () => ({
  checkStorage: () => checkStorage(),
  isStorageUnavailable: () => unavailable,
  subscribeStorage: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
}));

const { StorageNotice } = await import("./StorageNotice");
const { StorageSettings } = await import("../StorageSettings/StorageSettings");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  unavailable = false;
  checkStorage.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("StorageNotice (Story 3.7)", () => {
  it("storage works: an empty status region, and storage is checked once", () => {
    act(() => root.render(<StorageNotice />));
    const region = container.querySelector("[role=status]")!;
    expect(region).not.toBeNull();
    expect(region.textContent).toBe("");
    expect(checkStorage).toHaveBeenCalledTimes(1);
  });

  it("unavailable at mount: the text shows", () => {
    unavailable = true;
    act(() => root.render(<StorageNotice />));
    expect(container.querySelector("[role=status]")?.textContent).toBe(t("storage.unavailable"));
  });

  it("a switch mid-session fills the existing region; no controls", () => {
    act(() => root.render(<StorageNotice />));
    const region = container.querySelector("[role=status]")!;
    unavailable = true;
    act(() => listeners.forEach((l) => l()));
    expect(container.querySelector("[role=status]")).toBe(region);
    expect(region.textContent).toBe(t("storage.unavailable"));
    expect(container.querySelectorAll("a, button, input").length).toBe(0);
  });
});

describe("StorageSettings (Story 3.7)", () => {
  it("Innstillinger › Lagring: the h2 labels the section and storage.warning is shown", () => {
    act(() => root.render(<StorageSettings />));
    const section = container.querySelector("section")!;
    const h2 = section.querySelector("h2")!;
    expect(h2.textContent).toBe(t("settings.storage.h2"));
    expect(section.getAttribute("aria-labelledby")).toBe(h2.id);
    expect(section.querySelector("p")?.textContent).toBe(t("storage.warning"));
  });
});
