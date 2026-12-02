// @vitest-environment happy-dom
// Story 4.4: the theme toggle in the top bar. Flag on: an icon button before 'Innstillinger' (wide) named
// `theme.toggle` for the target mode, and a 'Mer' menu item with the same text that toggles without
// navigating. Flag off: neither exists. The theme itself is AppSettings' job (stubbed here).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureName } from "../../features";
import { t } from "../../i18n/messages";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../NoteSession/NoteSession", () => ({ useNoteSession: () => ({ session: null }) }));
const toggleTheme = vi.fn();
const appSettings = { settings: { schemaVersion: 1 }, theme: "light" as "light" | "dark", toggleTheme };
vi.mock("../AppSettings/AppSettings", () => ({ useAppSettings: () => appSettings }));
const shipped = (await vi.importActual<typeof import("../../features")>("../../features")).features;
const flags: Record<FeatureName, boolean> = { ...shipped };
vi.mock("../../features", () => ({ features: flags }));

const { TopBar } = await import("./TopBar");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render() {
  act(() => root.render(<TopBar />));
}

const wide = () => container.querySelector("nav > div:first-child")!;
const toggle = () => wide().querySelector<HTMLButtonElement>("button");
const more = () => container.querySelector<HTMLButtonElement>("nav > div:last-child button")!;

async function openMenu() {
  more().focus();
  await act(async () => {
    more().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  });
  return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
}

beforeEach(() => {
  Object.assign(flags, shipped, { darkMode: true });
  appSettings.theme = "light";
  toggleTheme.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = "";
});

describe("theme toggle, flag on", () => {
  it("puts an icon button before 'Innstillinger', named for the target mode", () => {
    render();
    const button = toggle()!;
    expect(button.getAttribute("aria-label")).toBe(t("theme.toggle.dark"));
    expect(button.getAttribute("type")).toBe("button");
    expect(button.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
    expect(button.nextElementSibling!.textContent).toBe(t("nav.settings"));
    act(() => button.click());
    expect(toggleTheme).toHaveBeenCalledTimes(1);
  });

  it("names the light mode while Kveldsmodus is on, and keeps the same element", () => {
    render();
    const before = toggle();
    appSettings.theme = "dark";
    render();
    expect(toggle()).toBe(before);
    expect(toggle()!.getAttribute("aria-label")).toBe(t("theme.toggle.light"));
  });

  it("adds a 'Mer' item after 'Innstillinger' with the same text that toggles", async () => {
    render();
    const items = await openMenu();
    expect(items.map((i) => i.textContent)).toEqual([t("nav.settings"), t("theme.toggle.dark")]);
    expect(items[1].tagName).not.toBe("A");
    await act(async () => items[1].click());
    expect(toggleTheme).toHaveBeenCalledTimes(1);
  });
});

describe("theme toggle, flag off", () => {
  it("renders no toggle and no menu item", async () => {
    flags.darkMode = false;
    render();
    expect(toggle()).toBeNull();
    const items = await openMenu();
    expect(items.map((i) => i.textContent)).toEqual([t("nav.settings")]);
  });
});
