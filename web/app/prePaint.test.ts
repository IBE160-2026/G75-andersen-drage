// Story 4.4: the pre-paint script (AD-15) runs against a fake document, localStorage and matchMedia.
// I/O matrix: first open with OS dark, manual choice wins, bad stored value, storage blocked, flag off.
import { describe, expect, it } from "vitest";
import { SETTINGS_KEY } from "../storage/settings";
import { DARK_QUERY, prePaintScript } from "./prePaint";

type Env = { stored?: string | null; throws?: boolean; osDark?: boolean; noMatchMedia?: boolean };

function run(darkMode: boolean, env: Env) {
  const dataset: Record<string, string> = {};
  const queries: string[] = [];
  const localStorage = {
    getItem(key: string) {
      if (env.throws) throw new Error("SecurityError");
      return key === SETTINGS_KEY ? (env.stored ?? null) : null;
    },
  };
  const window = env.noMatchMedia
    ? {}
    : {
        matchMedia(query: string) {
          queries.push(query);
          return { matches: query === DARK_QUERY && !!env.osDark };
        },
      };
  const document = { documentElement: { dataset } };
  new Function("document", "localStorage", "window", prePaintScript(darkMode))(document, localStorage, window);
  return { dataset, queries };
}

const settings = (value: Record<string, unknown>) => JSON.stringify({ schemaVersion: 1, ...value });

describe("pre-paint script, flag on", () => {
  it("follows the OS without a stored choice", () => {
    expect(run(true, { osDark: true }).dataset.theme).toBe("dark");
    expect(run(true, { osDark: false }).dataset.theme).toBe("light");
    expect(run(true, { osDark: true }).queries).toEqual([DARK_QUERY]);
  });

  it("lets a stored choice win over the OS", () => {
    expect(run(true, { stored: settings({ theme: "light" }), osDark: true }).dataset.theme).toBe("light");
    expect(run(true, { stored: settings({ theme: "dark" }), osDark: false }).dataset.theme).toBe("dark");
    expect(run(true, { stored: settings({ theme: "light" }), osDark: true }).queries).toEqual([]);
  });

  it.each([
    ["an unknown theme", settings({ theme: "blue" })],
    ["corrupt JSON", "{nope"],
    ["an unknown schemaVersion", JSON.stringify({ schemaVersion: 2, theme: "light" })],
    ["a non-object", JSON.stringify(5)],
  ])("falls back to the OS on %s", (_name, stored) => {
    expect(run(true, { stored, osDark: true }).dataset.theme).toBe("dark");
  });

  it("falls back to the OS when storage throws, and to light without matchMedia", () => {
    expect(run(true, { throws: true, osDark: true }).dataset).toEqual({ theme: "dark", consent: "unset" });
    expect(run(true, { noMatchMedia: true }).dataset.theme).toBe("light");
  });
});

describe("pre-paint script, flag off", () => {
  it("is always light and never asks the OS", () => {
    const r = run(false, { stored: settings({ theme: "dark" }), osDark: true });
    expect(r.dataset.theme).toBe("light");
    expect(r.queries).toEqual([]);
  });
});

describe("pre-paint consent", () => {
  it.each([true, false])("sets data-consent from a stored decision (flag %s)", (flag) => {
    expect(run(flag, { stored: settings({ consent: "accepted" }) }).dataset.consent).toBe("accepted");
    expect(run(flag, { stored: settings({ consent: "declined", theme: "dark" }) }).dataset.consent).toBe("declined");
    expect(run(flag, { stored: settings({ consent: "maybe" }) }).dataset.consent).toBe("unset");
    expect(run(flag, {}).dataset.consent).toBe("unset");
  });
});
