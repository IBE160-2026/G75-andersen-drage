// @vitest-environment happy-dom
// Story 4.3: Innstillinger › Sletting. Flag on: the h2 'Sletting' and the 'Spør før notater slettes for godt'
// switch (on when the setting is absent, 'På' / 'Av' beside it), which calls setDeleteWarning. Flag off: nothing.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureName } from "../../features";
import { t } from "../../i18n/messages";

const setDeleteWarning = vi.fn();
const appSettings: { settings: { schemaVersion: 1; deleteWarning?: boolean }; setDeleteWarning: typeof setDeleteWarning } = {
  settings: { schemaVersion: 1 },
  setDeleteWarning,
};
vi.mock("../AppSettings/AppSettings", () => ({ useAppSettings: () => appSettings }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { DeleteSettings } = await import("./DeleteSettings");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(flags, shipped, { archive: true });
  appSettings.settings = { schemaVersion: 1 };
  setDeleteWarning.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = () => act(() => root.render(<DeleteSettings />));
const toggle = () => container.querySelector<HTMLButtonElement>('[role="switch"]')!;

describe("DeleteSettings (Story 4.3)", () => {
  it("flag off: nothing rendered", () => {
    flags.archive = false;
    render();
    expect(container.innerHTML).toBe("");
  });

  it("absent setting: the switch is on, labelled, 'På' beside it; a click turns it off", () => {
    render();
    expect(container.querySelector("h2")?.textContent).toBe(t("settings.delete.h2"));
    expect(toggle().getAttribute("aria-checked")).toBe("true");
    expect(container.querySelector(`label[for="${toggle().id}"]`)?.textContent).toBe(t("settings.deleteWarning"));
    expect(container.textContent).toContain(t("toggle.on"));
    act(() => toggle().click());
    expect(setDeleteWarning).toHaveBeenCalledWith(false);
  });

  it("stored false: off, 'Av'; a click turns it on", () => {
    appSettings.settings = { schemaVersion: 1, deleteWarning: false };
    render();
    expect(toggle().getAttribute("aria-checked")).toBe("false");
    expect(container.textContent).toContain(t("toggle.off"));
    act(() => toggle().click());
    expect(setDeleteWarning).toHaveBeenCalledWith(true);
  });
});
