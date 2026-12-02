// @vitest-environment happy-dom
// Story 4.1: Innstillinger › Studier. Flag on: a 'Hurtigtaster' switch after 'Demomodus' (on when the setting
// is absent, 'På' / 'Av' beside it, described by settings.shortcuts.desc), which calls setShortcuts.
// Flag off: only 'Demomodus'.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureName } from "../../features";
import { t } from "../../i18n/messages";
import type { Settings } from "../../storage/settings";

const setShortcuts = vi.fn();
const setDemoMode = vi.fn();
const appSettings: { settings: Settings; provider: string; setDemoMode: typeof setDemoMode; setShortcuts: typeof setShortcuts } = {
  settings: { schemaVersion: 1 },
  provider: "OpenRouter",
  setDemoMode,
  setShortcuts,
};
vi.mock("../AppSettings/AppSettings", () => ({ useAppSettings: () => appSettings }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { DemoSettings } = await import("./DemoSettings");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(flags, shipped, { shortcuts: true });
  appSettings.settings = { schemaVersion: 1 };
  setShortcuts.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = () => act(() => root.render(<DemoSettings />));
const switches = () => [...container.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
const label = (s: HTMLElement) => container.querySelector(`label[for="${s.id}"]`)?.textContent;

describe("DemoSettings 'Hurtigtaster' (Story 4.1)", () => {
  it("flag off: only 'Demomodus'", () => {
    flags.shortcuts = false;
    render();
    expect(switches().map(label)).toEqual([t("settings.demo")]);
    expect(container.textContent).not.toContain(t("settings.shortcuts"));
  });

  it("absent setting: on after 'Demomodus', described, 'På' beside it; a click turns it off", () => {
    render();
    expect(switches().map(label)).toEqual([t("settings.demo"), t("settings.shortcuts")]);
    const toggle = switches()[1];
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(document.getElementById(toggle.getAttribute("aria-describedby")!)?.textContent).toBe(t("settings.shortcuts.desc"));
    expect(toggle.parentElement?.textContent).toBe(t("toggle.on"));
    act(() => toggle.click());
    expect(setShortcuts).toHaveBeenCalledWith(false);
  });

  it("stored false: off, 'Av'; a click turns it on", () => {
    appSettings.settings = { schemaVersion: 1, shortcuts: false };
    render();
    const toggle = switches()[1];
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(toggle.parentElement?.textContent).toBe(t("toggle.off"));
    act(() => toggle.click());
    expect(setShortcuts).toHaveBeenCalledWith(true);
  });
});
