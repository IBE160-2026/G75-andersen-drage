// Story 3.7: robust storage (FR-21, AD-10, NFR-8, UX-DR32). Without IndexedDB, and after a quota error, the
// app runs on memory, shows `storage.unavailable` in a strip under the top bar and the study loop keeps
// working; an unreadable Note is reset with `storage.reset`; `storage.warning` shows once after Consent and
// stays in Innstillinger › Lagring. Generation is served by the Proxy from its Demo Fixtures (no key).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { putRaw, readStore, seedConsent, seedNoteRecords, type SeedNote } from "./seed";

const MSG = {
  unavailable: "Fremgangen din lagres ikke.",
  reset: "Lagrede data kunne ikke leses og er tilbakestilt.",
  warning: "Noen nettlesere sletter lagrede data etter en tid, eller når et privat vindu lukkes.",
  notes: "Dine notater",
};
const SCRUM = { title: "Smidig utvikling og Scrum", noteHash: "2e473642b71bb22d923c1336d60124f5fe636517a5d70b5f89a49984c84f02b1" };

async function axeBlocking(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** The strip: the status region between the header and main that holds `storage.unavailable`. */
const strip = (page: Page) => page.getByRole("status").filter({ hasText: MSG.unavailable });

/** Demovelger → the Scrum sample, generated from its Fixture, then 'Start runde'. */
async function startDemoRound(page: Page) {
  await page.goto("/demo");
  await page.getByRole("button", { name: new RegExp(`^${SCRUM.title}`) }).click();
  await expect(page.getByRole("heading", { name: "Sammendrag" })).toBeVisible({ timeout: 30_000 });
  await page.locator("main").getByRole("button", { name: "Start runde", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Runde 1" })).toBeFocused();
}

const btn = (page: Page, name: string) => page.locator("main").getByRole("button", { name, exact: true });

/** Marks every card known and answers every question with option A, up to Resultat. */
async function playToResult(page: Page) {
  const first = page.getByRole("heading", { level: 2, name: /^Kort 1 av \d+$/ });
  await expect(first).toBeVisible();
  const cards = Number((await first.textContent())!.match(/av (\d+)/)![1]);
  for (let x = 1; x <= cards; x++) {
    await expect(page.getByRole("heading", { level: 2, name: `Kort ${x} av ${cards}` })).toBeVisible();
    await btn(page, "Snu kortet").click();
    await btn(page, "Kunne det").click();
  }
  const q1 = page.getByRole("heading", { level: 2, name: /^Spørsmål 1 av \d+$/ });
  await expect(q1).toBeFocused();
  const questions = Number((await q1.textContent())!.match(/av (\d+)/)![1]);
  for (let x = 1; x <= questions; x++) {
    await expect(page.getByRole("heading", { level: 2, name: `Spørsmål ${x} av ${questions}` })).toBeFocused();
    await page.locator("main ul").getByRole("button", { name: /^A / }).click();
    await expect(page.locator('main [aria-live="polite"]')).not.toHaveText("");
    await btn(page, x < questions ? "Neste spørsmål" : "Se resultatet").click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Resultat", exact: true })).toBeFocused();
  await expect(page.locator("main h1 + p")).toHaveText(new RegExp(`^\\d+ av ${questions} riktige$`));
}

test("no IndexedDB: the strip on every screen, and a Demo Round still reaches Resultat; axe clean at 1280 and 320 px", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { configurable: true, get: () => undefined });
  });
  await seedConsent(page, "accepted");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(strip(page)).toBeVisible();
  // The strip sits between the header and main, and adds no Tab stop.
  expect(
    await page.evaluate(() => {
      const region = [...document.querySelectorAll('[role="status"]')].find((el) => el.textContent?.includes("lagres ikke"))!;
      const header = document.querySelector("header")!;
      const main = document.querySelector("main")!;
      return (
        !!(header.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        !!(region.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        region.querySelectorAll("a, button, input, [tabindex]").length === 0
      );
    }),
  ).toBe(true);
  expect(await axeBlocking(page)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(await axeBlocking(page)).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 800 });

  await startDemoRound(page);
  await expect(strip(page)).toBeVisible();
  await playToResult(page);
  await expect(strip(page)).toBeVisible();

  // A reload starts a new session: still no IndexedDB, so the strip shows on Innstillinger too.
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(strip(page)).toBeVisible();
});

test("quota error during a mark: the card advances and the strip shows; the mark is kept in memory, not on disk", async ({ page }) => {
  await seedConsent(page, "accepted");
  await page.setViewportSize({ width: 1280, height: 800 });
  await startDemoRound(page);
  await expect(strip(page)).toHaveCount(0);
  const first = page.getByRole("heading", { level: 2, name: /^Kort 1 av \d+$/ });
  const cards = Number((await first.textContent())!.match(/av (\d+)/)![1]);
  // The disk is now full: every IndexedDB put fails with a quota error.
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await btn(page, "Snu kortet").click();
  await btn(page, "Kunne det").click();
  await expect(page.getByRole("heading", { level: 2, name: `Kort 2 av ${cards}` })).toBeFocused();
  await expect(strip(page)).toBeVisible();
  await expect(page.locator("main").getByText("Det gikk ikke å lage kort og quiz nå.")).toHaveCount(0);
  // IndexedDB still holds the Round without the answer: the mark lives in memory only.
  const rounds = await readStore(page, "rounds");
  expect(rounds.map((r) => (r.answers as unknown[]).length)).toEqual([0]);
});

const note = (noteHash: string, title: string): SeedNote => ({
  noteHash,
  title,
  sourceType: "txt",
  wordCount: 200,
  passages: [{ id: "p1", text: "Et avsnitt." }],
  normalizationVersion: 1,
  currentCacheKey: `${noteHash}:2:m`,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt: null,
});

test("an unreadable Note (unknown schemaVersion) is reset on Start with storage.reset; the other Note stays", async ({ page }) => {
  await seedConsent(page, "accepted");
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const good = note("a".repeat(64), "Godt notat");
  const bad = note("b".repeat(64), "Ødelagt notat");
  await seedNoteRecords(page, good, null);
  await seedNoteRecords(page, bad, null);
  await putRaw(page, "notes", { ...bad, schemaVersion: 99 });

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: MSG.notes })).toBeFocused();
  await expect(page.locator("main").getByText(MSG.reset)).toBeVisible();
  await expect(page.getByRole("link", { name: good.title })).toBeVisible();
  await expect(page.getByRole("link", { name: bad.title })).toHaveCount(0);
  expect((await readStore(page, "notes")).map((n) => n.noteHash)).toEqual([good.noteHash]);

  await page.reload();
  await expect(page.getByRole("link", { name: good.title })).toBeVisible();
  await expect(page.locator("main").getByText(MSG.reset)).toHaveCount(0);
});

test("an unreadable Note opened by URL shows storage.reset with the way back", async ({ page }) => {
  await seedConsent(page, "accepted");
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const bad = note("c".repeat(64), "Ødelagt notat");
  await putRaw(page, "notes", { ...bad, schemaVersion: 1, importanceLevel: "høy" });
  await page.goto(`/notat/${bad.noteHash}`);
  await expect(page.getByRole("heading", { level: 1, name: MSG.reset })).toBeFocused();
  await expect(page.locator("main").getByRole("link", { name: "Tilbake til start" })).toBeVisible();
  expect(await readStore(page, "notes")).toEqual([]);
});

test("storage.warning: once on the first Start after Consent, then in Innstillinger › Lagring; no Tab stop, 320 px", async ({ page }) => {
  await seedConsent(page, "accepted");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const warning = page.locator("main").getByText(MSG.warning);
  await expect(warning).toBeVisible();
  expect(await warning.evaluate((el) => el.closest('[role="status"], [aria-live]') === null)).toBe(true);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(await axeBlocking(page)).toEqual([]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("torsa.settings")!).storageWarningShown)).toBe(true);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(warning).toHaveCount(0);

  await page.goto("/innstillinger");
  const section = page.getByRole("region", { name: "Lagring" });
  await expect(section.getByRole("heading", { level: 2, name: "Lagring" })).toBeVisible();
  await expect(section.getByText(MSG.warning)).toBeVisible();
  expect(await axeBlocking(page)).toEqual([]);
});
