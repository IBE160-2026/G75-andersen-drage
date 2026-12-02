// Story 4.4: Kveldsmodus (dark mode) (AD-15, UX-DR34, NFR-7). The pre-paint script sets data-theme from the
// stored choice, else prefers-color-scheme; the theme toggle (top bar from 768 px, 'Mer' below) flips it and
// stores the choice, which then wins over the OS. With features.darkMode off one test checks that there is no
// toggle and the theme stays light. The Demo loop is served by the Proxy from its Fixtures (no key).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { features } from "../web/features";
import { axeBlocking, mainButton, overflow, seedConsent, SETTINGS_KEY } from "./seed";

const TO_DARK = "Bytt til mørk modus";
const TO_LIGHT = "Bytt til lys modus";
const SHADOW = "rgba(0, 0, 0, 0.35) 0px 8px 24px 0px";

const html = (page: Page) => page.locator("html");
const banner = (page: Page) => page.getByRole("banner");
const more = (page: Page) => page.getByRole("button", { name: "Mer" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Før du starter" });

/** Seeds the whole settings object once per tab (same guard as seedConsent), so reloads see what the app stored. */
async function seedSettings(page: Page, settings: Record<string, unknown>) {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("e2e-seeded")) return;
      sessionStorage.setItem("e2e-seeded", "1");
      localStorage.setItem(key, value);
    },
    [SETTINGS_KEY, JSON.stringify(settings)] as const,
  );
}

const storedTheme = (page: Page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw).theme ?? null);
  }, SETTINGS_KEY);

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
}

/** The box-shadow of the first element matching `selector` or its nearest ancestor that has one ("none" if none). */
const shadowAround = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const s = getComputedStyle(n).boxShadow;
      if (s !== "none") return s;
    }
    return "none";
  });

async function checkDark(page: Page) {
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  expect(await axeBlocking(page)).toEqual([]);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
}

test.describe("flag on", () => {
  test.beforeEach(() => {
    test.skip(!features.darkMode, "darkMode is off");
  });

  test("OS dark, no stored choice: data-theme is dark before the body exists (no flash)", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await seedConsent(page, "accepted");
    await page.addInitScript(() => {
      const w = window as unknown as { atBody?: string; atDcl?: string };
      new MutationObserver((_, observer) => {
        if (!document.body) return;
        w.atBody = document.documentElement.dataset.theme ?? "none";
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
      document.addEventListener("DOMContentLoaded", () => {
        w.atDcl = document.documentElement.dataset.theme ?? "none";
      });
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const seen = await page.evaluate(() => {
      const w = window as unknown as { atBody?: string; atDcl?: string };
      return { atBody: w.atBody, atDcl: w.atDcl };
    });
    expect(seen).toEqual({ atBody: "dark", atDcl: "dark" });
    expect(await storedTheme(page)).toBeNull();
  });

  test("1280 px: the toggle sits before 'Innstillinger', flips with Enter, keeps focus, persists and wins over the OS", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await seedConsent(page, "accepted");
    await open(page, "/");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    const toggle = banner(page).getByRole("button", { name: TO_LIGHT });
    await expect(toggle).toBeVisible();
    await expect(more(page)).toBeHidden();
    const box = (await toggle.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);

    // Tab order: the toggle, then 'Innstillinger'.
    await toggle.focus();
    await page.keyboard.press("Tab");
    await expect(banner(page).getByRole("link", { name: "Innstillinger" })).toBeFocused();

    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    const back = banner(page).getByRole("button", { name: TO_DARK });
    await expect(back).toBeFocused();
    expect(await storedTheme(page)).toBe("light");

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await expect(back).toBeVisible();
    // A stored choice ignores a later OS change.
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html(page)).toHaveAttribute("data-theme", "light");

    await back.click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(banner(page).getByRole("button", { name: TO_LIGHT })).toBeVisible();
    expect(await storedTheme(page)).toBe("dark");
  });

  test("320 px: the 'Mer' item flips the theme, focus returns to 'Mer', the choice persists over a reload", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.emulateMedia({ colorScheme: "light" });
    await seedConsent(page, "accepted");
    await open(page, "/");
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await expect(banner(page).getByRole("button", { name: TO_DARK })).toBeHidden();

    await more(page).focus();
    await page.keyboard.press("Enter");
    const settingsItem = page.getByRole("menuitem", { name: "Innstillinger" });
    await expect(settingsItem).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const item = page.getByRole("menuitem", { name: TO_DARK });
    await expect(item).toBeFocused();
    expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(more(page)).toBeFocused();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await storedTheme(page)).toBe("dark");

    // Esc closes and returns focus to 'Mer'; the item now names the light mode.
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: TO_LIGHT })).toBeVisible();
    // The open 'Mer' menu in Kveldsmodus is axe clean too. Scoped to the menu: while it is open, Radix's modal
    // menu sets aria-hidden on the page behind it, which axe reports as aria-hidden-focus in either theme.
    const menuAxe = await new AxeBuilder({ page }).include('[role="menu"]').analyze();
    expect(menuAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(more(page)).toBeFocused();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test("no stored choice: the theme follows the OS live; an invalid stored theme falls back to the OS", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await seedSettings(page, { schemaVersion: 1, consent: "accepted", theme: "blue" });
    // The settings reader resets the invalid object as for any other field, so the Consent gate shows again.
    await page.goto("/");
    await expect(dialog(page)).toBeVisible();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    expect(await storedTheme(page)).toBeNull();
  });

  test("Consent dialog in Kveldsmodus: axe clean, no overflow at 320 px, the card shadow", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await expect(dialog(page)).toBeVisible();
      await checkDark(page);
      expect(await shadowAround(page, '[role="dialog"]')).toBe(SHADOW);
    }
    // Lesesal: the same dialog carries no shadow.
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(dialog(page)).toBeVisible();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    expect(await shadowAround(page, '[role="dialog"]')).toBe("none");
  });

  for (const width of [1280, 320]) {
    test(`${width} px Kveldsmodus: Start, Innstillinger, Demovelger, Notatoversikt, Flashcard, Quiz, Resultat are axe clean with no overflow`, async ({ page }) => {
      // Walks a whole Demo Round; with the 15-concept Fixtures (Story 5.1) it ran 30.2 s against the 30 s default.
      test.setTimeout(60_000);
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme: "dark" });
      await seedConsent(page, "accepted");
      for (const path of ["/", "/innstillinger"]) {
        await open(page, path);
        await checkDark(page);
      }
      // No shadow outside the Flashcard and dialogs: none on the top bar or the Start screen.
      expect(await shadowAround(page, "header")).toBe("none");

      await open(page, "/demo");
      await checkDark(page);
      await page.getByRole("button", { name: /^Smidig utvikling og Scrum/ }).click();
      await expect(page.getByRole("heading", { name: "Sammendrag" })).toBeVisible({ timeout: 30_000 });
      await checkDark(page);
      if (width < 768) {
        await page.getByRole("tab", { name: "Kilde" }).click();
        await expect(page.locator("#source-label")).toBeVisible();
      }
      // Panel labels uppercase and tracked; Note content stays serif.
      const label = await page.locator("#source-label").evaluate((el) => {
        const s = getComputedStyle(el);
        return { transform: s.textTransform, spacing: s.letterSpacing };
      });
      expect(label.transform).toBe("uppercase");
      expect(label.spacing).not.toBe("normal");
      const source = await page
        .locator('[role="region"][aria-labelledby="source-label"] li p')
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily);
      expect(source).toMatch(/Georgia/);
      await checkDark(page);
      if (width < 768) await page.getByRole("tab", { name: "Studier" }).click();

      await mainButton(page, "Start runde").click();
      await expect(page.getByRole("heading", { level: 1, name: "Runde 1" })).toBeFocused();
      const first = page.getByRole("heading", { level: 2, name: /^Kort 1 av \d+$/ });
      await expect(first).toBeVisible();
      const cards = Number((await first.textContent())!.match(/av (\d+)/)![1]);
      for (let x = 1; x <= cards; x++) {
        await expect(page.getByRole("heading", { level: 2, name: `Kort ${x} av ${cards}` })).toBeVisible();
        await mainButton(page, "Snu kortet").click();
        if (x === 1) {
          await expect(mainButton(page, "Kunne det")).toBeVisible();
          await checkDark(page);
          expect(await shadowAround(page, 'main button:text-is("Kunne det")')).toBe(SHADOW);
        }
        await mainButton(page, "Kunne det").click();
      }
      const q1 = page.getByRole("heading", { level: 2, name: /^Spørsmål 1 av \d+$/ });
      await expect(q1).toBeFocused();
      await checkDark(page);
      const questions = Number((await q1.textContent())!.match(/av (\d+)/)![1]);
      for (let x = 1; x <= questions; x++) {
        await expect(page.getByRole("heading", { level: 2, name: `Spørsmål ${x} av ${questions}` })).toBeFocused();
        await page.locator("main ul").getByRole("button", { name: /^A / }).click();
        await expect(page.locator('main [aria-live="polite"]')).not.toHaveText("");
        if (x === 1) await checkDark(page);
        await mainButton(page, x < questions ? "Neste spørsmål" : "Se resultatet").click();
      }
      await expect(page.getByRole("heading", { level: 1, name: "Resultat", exact: true })).toBeFocused();
      await checkDark(page);
    });
  }

  test("1280 px Notatoversikt: element boxes match between Kveldsmodus and Lesesal; Lesesal has no card shadow or uppercase label", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await seedConsent(page, "accepted");
    await open(page, "/demo");
    await page.getByRole("button", { name: /^Smidig utvikling og Scrum/ }).click();
    await expect(page.getByRole("heading", { name: "Sammendrag" })).toBeVisible({ timeout: 30_000 });
    const boxes = () =>
      page.evaluate(() =>
        ["header", "main", "aside"].map((sel) => {
          const r = document.querySelector(sel)!.getBoundingClientRect();
          return { sel, x: r.x, width: r.width, ...(sel === "header" ? { height: r.height } : {}) };
        }),
      );
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    const dark = await boxes();
    await banner(page).getByRole("button", { name: TO_LIGHT }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    expect(await boxes()).toEqual(dark);
    expect(await shadowAround(page, "header")).toBe("none");
    // Lesesal: sentence-case panel label and no card shadow.
    expect(await page.locator("#source-label").evaluate((el) => getComputedStyle(el).textTransform)).toBe("none");
    await mainButton(page, "Start runde").click();
    await expect(page.getByRole("heading", { level: 1, name: "Runde 1" })).toBeFocused();
    await mainButton(page, "Snu kortet").click();
    await expect(mainButton(page, "Kunne det")).toBeVisible();
    expect(await shadowAround(page, 'main button:text-is("Kunne det")')).toBe("none");
  });
});

test("flag off: no theme toggle, and the theme stays light under a dark OS and a stored dark choice", async ({ page }) => {
  test.skip(features.darkMode, "darkMode is on");
  await page.emulateMedia({ colorScheme: "dark" });
  await seedSettings(page, { schemaVersion: 1, consent: "accepted", theme: "dark" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/");
  await expect(html(page)).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: /^Bytt til / })).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  await more(page).click();
  await expect(page.getByRole("menuitem", { name: "Innstillinger" })).toBeVisible();
  await expect(page.getByRole("menuitem")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(html(page)).toHaveAttribute("data-theme", "light");
});
