// @vitest-environment happy-dom
// Story 4.4: the theme in AppSettings. `theme` starts from what the pre-paint script set; `toggleTheme()`
// flips data-theme and stores the choice; the OS is followed live only while no choice is stored and the
// flag is on. With features.darkMode off the theme stays light and the toggle does nothing.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureName } from "../../features";
import { SETTINGS_KEY } from "../../storage/settings";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));
vi.mock("../../api/status", () => ({ fetchStatus: () => new Promise(() => {}) }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { AppSettingsProvider, useAppSettings } = await import("./AppSettings");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Listener = () => void;
let osDark = false;
let listeners: Set<Listener>;

function installMatchMedia() {
  listeners = new Set();
  window.matchMedia = ((query: string) => ({
    media: query,
    get matches() {
      return osDark;
    },
    addEventListener: (_type: string, l: Listener) => listeners.add(l),
    removeEventListener: (_type: string, l: Listener) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
}

function flipOs(dark: boolean) {
  osDark = dark;
  act(() => listeners.forEach((l) => l()));
}

let latest: ReturnType<typeof useAppSettings>;
function Probe() {
  latest = useAppSettings();
  return null;
}

let container: HTMLDivElement;
let root: Root;

function mount() {
  act(() =>
    root.render(
      <AppSettingsProvider>
        <Probe />
      </AppSettingsProvider>,
    ),
  );
}

const stored = () => JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
const theme = () => document.documentElement.dataset.theme;

beforeEach(() => {
  Object.assign(flags, shipped, { darkMode: true });
  localStorage.clear();
  osDark = false;
  installMatchMedia();
  document.documentElement.dataset.theme = "light";
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("theme, flag on", () => {
  it("starts from the pre-paint theme and follows the OS live while no choice is stored", () => {
    osDark = true;
    document.documentElement.dataset.theme = "dark";
    mount();
    expect(latest.theme).toBe("dark");
    flipOs(false);
    expect(theme()).toBe("light");
    expect(latest.theme).toBe("light");
    flipOs(true);
    expect(theme()).toBe("dark");
    expect(stored()).toBeNull();
  });

  it("toggles data-theme, stores the choice and then ignores the OS", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, consent: "accepted" }));
    mount();
    expect(latest.theme).toBe("light");
    act(() => latest.toggleTheme());
    expect(theme()).toBe("dark");
    expect(latest.theme).toBe("dark");
    expect(stored()).toEqual({ schemaVersion: 1, consent: "accepted", theme: "dark" });
    expect(listeners.size).toBe(0);
    flipOs(false);
    expect(theme()).toBe("dark");
    act(() => latest.toggleTheme());
    expect(theme()).toBe("light");
    expect(stored().theme).toBe("light");
  });

  it("never attaches the OS listener when a choice is stored", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, consent: "accepted", theme: "light" }));
    osDark = true;
    mount();
    expect(listeners.size).toBe(0);
    expect(theme()).toBe("light");
  });
});

describe("theme, stored choice applied", () => {
  it("corrects a disagreeing DOM theme at mount and applies a choice another tab stored once update() merges it", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, consent: "accepted", theme: "light" }));
    document.documentElement.dataset.theme = "dark";
    mount();
    expect(theme()).toBe("light");
    expect(latest.theme).toBe("light");

    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, consent: "accepted" }));
    act(() => root.unmount());
    root = createRoot(container);
    osDark = true;
    document.documentElement.dataset.theme = "dark";
    mount();
    expect(listeners.size).toBe(1);
    // Another tab stores "light"; this tab's next update() merges it.
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, consent: "accepted", theme: "light" }));
    act(() => latest.setDemoMode(true));
    expect(theme()).toBe("light");
    expect(latest.theme).toBe("light");
    expect(listeners.size).toBe(0);
  });
});

describe("theme, flag off", () => {
  it("stays light: no OS listener, toggle does nothing, nothing stored", () => {
    flags.darkMode = false;
    osDark = true;
    mount();
    expect(latest.theme).toBe("light");
    expect(listeners.size).toBe(0);
    act(() => latest.toggleTheme());
    expect(theme()).toBe("light");
    expect(stored()).toBeNull();
  });
});

describe("shortcuts (Story 4.1)", () => {
  it("setShortcuts stores the choice at once and keeps the other fields", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schemaVersion: 1, consent: "accepted" }));
    mount();
    expect(latest.settings.shortcuts).toBeUndefined();
    act(() => latest.setShortcuts(false));
    expect(latest.settings.shortcuts).toBe(false);
    expect(stored()).toEqual({ schemaVersion: 1, consent: "accepted", shortcuts: false });
    act(() => latest.setShortcuts(true));
    expect(stored().shortcuts).toBe(true);
  });
});

// Last in the file: once storage fails, the browser settings store stays on its in-memory fallback
// for the rest of this module, so no later test may rely on localStorage.
describe("theme, storage blocked", () => {
  it("toggle still works for the session and the in-memory choice detaches the OS listener", () => {
    const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "QuotaExceededError");
    });
    try {
      mount();
      act(() => latest.toggleTheme());
      expect(theme()).toBe("dark");
      expect(latest.theme).toBe("dark");
      expect(latest.settings.theme).toBe("dark");
      expect(listeners.size).toBe(0);
      flipOs(false);
      expect(theme()).toBe("dark");
      act(() => latest.toggleTheme());
      expect(theme()).toBe("light");
    } finally {
      setItem.mockRestore();
    }
  });
});
