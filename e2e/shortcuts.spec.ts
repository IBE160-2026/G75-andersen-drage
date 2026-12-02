// Story 4.1: keyboard shortcuts for Flashcards and Quiz (NFR-6, WCAG 2.1.4, AD-17, UX-DR16, UX-DR32). Behind
// features.shortcuts, Space reveals the card, 1 / 2 mark it and 1–4 pick Quiz options A–D, only with focus on
// the Round h1, the Item h2 or inside the Item region, never on a control or with a dialog / menu open. 'Hurtigtaster' in
// Innstillinger › Studier turns them off. Buttons with a shortcut show an aria-hidden hint and carry
// aria-keyshortcuts. Every Round is a Demo Round (the Proxy serves the Fixture; no API key). With the flag off
// one test checks that no row, hint or aria-keyshortcuts exists.
import { expect, test, type Page } from "@playwright/test";
import { features } from "../web/features";
import { axeBlocking, mainButton, overflow, readStore, seedConsent, SETTINGS_KEY, startDemoRound } from "./seed";

const MSG = {
  reveal: "Snu kortet",
  unknown: "Kunne det ikke",
  known: "Kunne det",
  next: "Neste spørsmål",
  result: "Se resultatet",
  space: "Mellomrom",
  setting: "Hurtigtaster",
  on: "På",
  off: "Av",
};

const itemHeading = (page: Page) => page.locator("#round-item-heading");
const answer = (page: Page) => page.locator("main section p[tabindex='-1']");
const hints = (page: Page) => page.locator("main button > span[aria-hidden='true']").filter({ hasNotText: /[✓✗]/ });
const options = (page: Page) => page.locator("main ul button");
const live = (page: Page) => page.locator('main [aria-live="polite"]');
const shortcutSwitch = (page: Page) => page.getByRole("switch", { name: MSG.setting });
const storedAnswers = async (page: Page) =>
  ((await readStore(page, "rounds"))[0]?.answers as unknown[] | undefined)?.length ?? 0;

/**
 * Records, per Space keydown, whether the page prevented it (window listens last in the bubble phase), so
 * "Space never scrolls" is checked without depending on the page's height.
 */
async function trackSpace(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { spaces: boolean[] };
    w.spaces = [];
    window.addEventListener("keydown", (e) => {
      if (e.key === " ") w.spaces.push(e.defaultPrevented);
    });
  });
}
const lastSpace = (page: Page) => page.evaluate(() => (window as unknown as { spaces: boolean[] }).spaces.at(-1));

/** The Round mounts with focus on its h1 'Runde n' (Story 2.1), which is in shortcut scope: no Tab needed. */
async function expectMountedFocus(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: /^Runde \d+$/ })).toBeFocused();
}

test.describe("flag on", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!features.shortcuts, "shortcuts is off");
    await seedConsent(page, "accepted");
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("from the mounted h1: Space → 2 → Space through every card without Tab, then 1–4 pick quiz options; Space never scrolls", async ({ page }) => {
    await startDemoRound(page);
    await trackSpace(page);
    await expectMountedFocus(page);
    const cards = Number((await itemHeading(page).textContent())!.match(/av (\d+)/)![1]);
    await expect(mainButton(page, MSG.reveal)).toHaveAttribute("aria-keyshortcuts", "Space");
    await expect(hints(page)).toHaveText([MSG.space]);
    expect(await axeBlocking(page)).toEqual([]);

    for (let x = 1; x <= cards; x++) {
      await expect(itemHeading(page)).toHaveText(`Kort ${x} av ${cards}`);
      // Card 1 starts from the mounted h1; every later card from the h2 the advance focuses.
      if (x > 1) await expect(itemHeading(page)).toBeFocused();
      await page.keyboard.press("Space");
      await expect(answer(page)).toBeFocused();
      expect(await lastSpace(page)).toBe(true);
      await expect(mainButton(page, MSG.unknown)).toHaveAttribute("aria-keyshortcuts", "1");
      await expect(mainButton(page, MSG.known)).toHaveAttribute("aria-keyshortcuts", "2");
      await expect(hints(page)).toHaveText(["1", "2"]);
      // Space on the back does nothing and is not prevented: the card stays on its answer.
      await page.keyboard.press("Space");
      expect(await lastSpace(page)).toBe(false);
      await expect(answer(page)).toBeVisible();
      await page.keyboard.press("2");
      await expect.poll(() => storedAnswers(page)).toBe(x);
    }

    const first = /^Spørsmål 1 av (\d+)$/;
    await expect(itemHeading(page)).toHaveText(first);
    await expect(itemHeading(page)).toBeFocused();
    const questions = Number((await itemHeading(page).textContent())!.match(first)![1]);
    for (let x = 1; x <= questions; x++) {
      await expect(itemHeading(page)).toHaveText(`Spørsmål ${x} av ${questions}`);
      await expect(itemHeading(page)).toBeFocused();
      await expect(options(page).first()).toHaveAttribute("aria-keyshortcuts", "1");
      await expect(hints(page)).toHaveText(["1", "2", "3", "4"]);
      const pick = (x - 1) % 4;
      await page.keyboard.press(String(pick + 1));
      await expect(live(page)).not.toHaveText("");
      // The picked option (display order) carries the ✓ / ✗ mark; no other wrong choice is made.
      await expect(options(page).nth(pick).locator("span[aria-hidden='true']")).toHaveText(/[✓✗]/);
      await expect(hints(page)).toHaveCount(0);
      // Answered: 1–4 do nothing (the stored answer count stays).
      const stored = await storedAnswers(page);
      await page.keyboard.press(String(((pick + 1) % 4) + 1));
      await expect(live(page)).not.toHaveText("");
      expect(await storedAnswers(page)).toBe(stored);
      await mainButton(page, x < questions ? MSG.next : MSG.result).click();
    }
    await expect(page.getByRole("heading", { level: 1, name: "Resultat", exact: true })).toBeFocused();
  });

  test("on a control: Space on 'Snu kortet' activates it once, 1 / 2 on the marks and 'Kilde' do nothing", async ({ page }) => {
    await startDemoRound(page);
    await trackSpace(page);
    await mainButton(page, MSG.reveal).focus();
    await page.keyboard.press("Space");
    await expect(answer(page)).toBeFocused();
    // Native activation only: the shortcut did not also handle (prevent) the same Space.
    expect(await lastSpace(page)).toBe(false);
    await expect(itemHeading(page)).toHaveText(/^Kort 1 av/);

    await mainButton(page, MSG.unknown).focus();
    await page.keyboard.press("2");
    const source = page.locator("main section").getByRole("button", { name: /^Kilde: P\d+$/ }).first();
    await source.focus();
    await page.keyboard.press("1");
    await expect(itemHeading(page)).toHaveText(/^Kort 1 av/);
    expect(await storedAnswers(page)).toBe(0);
  });

  test("'Mer' menu open: 1 does not mark the card", async ({ page }) => {
    await startDemoRound(page);
    await expectMountedFocus(page);
    await page.keyboard.press("Space");
    await expect(answer(page)).toBeFocused();
    await page.setViewportSize({ width: 600, height: 800 });
    await answer(page).focus();
    await page.getByRole("button", { name: "Mer" }).click();
    await expect(page.locator("[role=menu]")).toBeVisible();
    await page.keyboard.press("1");
    await page.keyboard.press("Escape");
    await expect(page.locator("[role=menu]")).toBeHidden();
    await expect(itemHeading(page)).toHaveText(/^Kort 1 av/);
    await expect(answer(page)).toBeVisible();
    expect(await storedAnswers(page)).toBe(0);
  });

  test("'Hurtigtaster' off: stored, survives reload, keys do nothing and no hints; 320 px row fits", async ({ page }) => {
    await page.goto("/innstillinger");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(shortcutSwitch(page)).toHaveAttribute("aria-checked", "true");
    await expect(shortcutSwitch(page)).toHaveAccessibleDescription(
      "Mellomrom snur kortet, 1 og 2 merker det, 1–4 velger svar i quizen.",
    );
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(await axeBlocking(page)).toEqual([]);

    await shortcutSwitch(page).click();
    await expect(shortcutSwitch(page)).toHaveAttribute("aria-checked", "false");
    await expect(shortcutSwitch(page).locator("xpath=..")).toContainText(MSG.off);
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).shortcuts, SETTINGS_KEY)).toBe(false);
    await page.reload();
    await expect(shortcutSwitch(page)).toHaveAttribute("aria-checked", "false");

    await page.setViewportSize({ width: 1280, height: 800 });
    await startDemoRound(page);
    await expectMountedFocus(page);
    await page.keyboard.press("Space");
    await expect(answer(page)).toHaveCount(0);
    await expect(page.locator("main [aria-keyshortcuts]")).toHaveCount(0);
    await expect(hints(page)).toHaveCount(0);
    // The buttons still work as in Story 2.2.
    await mainButton(page, MSG.reveal).click();
    await expect(answer(page)).toBeFocused();
    await expect(hints(page)).toHaveCount(0);
  });
});

test("flag off: no 'Hurtigtaster' row, no hints, no aria-keyshortcuts, keys do nothing", async ({ page }) => {
  test.skip(features.shortcuts, "shortcuts is on");
  await seedConsent(page, "accepted");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("switch", { name: "Demomodus" })).toBeVisible();
  await expect(shortcutSwitch(page)).toHaveCount(0);
  await startDemoRound(page);
  await expectMountedFocus(page);
  await page.keyboard.press("Space");
  await expect(answer(page)).toHaveCount(0);
  await expect(page.locator("main [aria-keyshortcuts]")).toHaveCount(0);
  await expect(hints(page)).toHaveCount(0);
});
