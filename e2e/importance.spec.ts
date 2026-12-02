// Story 4.2: Importance Level on Notes (FR-27, UX-DR29/30). Behind features.importance, each 'Dine notater'
// row has a native importance select (a Tab stop after the title link, before 'Arkiver'); the list is ordered
// by level (1 first), then last practised. A change is stored, re-sorts at once, keeps focus on the same
// Note's select, is announced politely, and survives a reload. The Notes are seeded straight into IndexedDB;
// nothing here calls the Proxy. With the flag off one test checks that no select exists.
import { expect, test, type Page } from "@playwright/test";
import { features } from "../web/features";
import { axeBlocking, emptyStudySet, overflow, readStore, seedConsent, seedNoteRecords, type SeedNote } from "./seed";

const BRAND = "Torsas læringsassistent";
const LIST_H1 = "Dine notater";

const hash = (c: string) => c.repeat(64);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};
const seedNote = (c: string, title: string, importanceLevel: number, lastPractisedAt: string | null): SeedNote => ({
  noteHash: hash(c),
  title,
  sourceType: "md",
  wordCount: 200,
  passages: [{ id: "p1", text: "Tekst." }],
  normalizationVersion: 1,
  currentCacheKey: `${hash(c)}:2:m`,
  archived: false,
  importanceLevel,
  lastPractisedAt,
});

// Alfa(2, today), Beta(1, 3 days), Gamma(3, yesterday) → Beta, Alfa, Gamma.
const A = seedNote("a", "Alfa", 2, daysAgo(0));
const B = seedNote("b", "Beta", 1, daysAgo(3));
const C = seedNote("c", "Gamma", 3, daysAgo(1));

/** Each Note with its (empty) current Study Set; without one the list read would reset the Note. */
async function seed(page: Page, notes: SeedNote[]) {
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  for (const note of notes) await seedNoteRecords(page, note, emptyStudySet(note.currentCacheKey));
}

async function openStart(page: Page) {
  await page.getByRole("link", { name: BRAND }).click();
  await expect(page.getByRole("heading", { level: 1, name: LIST_H1, exact: true })).toBeFocused();
}

const titles = (page: Page) => page.locator("main ul").first().getByRole("listitem").locator("a");
const select = (page: Page, note: SeedNote) => page.locator(`select[data-row-importance="${note.noteHash}"]`);
const announcement = (page: Page) => page.locator("main [role='status'].visually-hidden");

test.describe("flag on", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!features.importance, "importance is off");
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedConsent(page, "accepted");
    await seed(page, [A, B, C]);
    await openStart(page);
  });

  test("order by level, Tab order link → select → 'Arkiver', changes up and down keep focus and are announced, reload keeps order", async ({ page }) => {
    await expect(titles(page)).toHaveText([B.title, A.title, C.title]);
    await expect(select(page, C)).toHaveAccessibleName("Viktighet for Gamma: 3 (1 er viktigst)");
    await expect(select(page, C)).toHaveValue("3");

    await page.getByRole("link", { name: C.title, exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(select(page, C)).toBeFocused();
    if (features.archive) {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: `Arkiver ${C.title}`, exact: true })).toBeFocused();
    }

    await select(page, C).focus();
    await select(page, C).selectOption("1");
    // Gamma(1, yesterday) and Beta(1, 3 days): both level 1, Gamma practised more recently, so first.
    await expect(titles(page)).toHaveText([C.title, B.title, A.title]);
    await expect(select(page, C)).toBeFocused();
    await expect(select(page, C)).toHaveValue("1");
    await expect(announcement(page)).toHaveText("Gamma: viktighet 1, nå nummer 1 i listen.");
    await expect
      .poll(async () => (await readStore(page, "notes")).find((n) => n.noteHash === C.noteHash)?.importanceLevel)
      .toBe(1);

    // Moving a Note down makes React move its row node; focus must still end on its select.
    await select(page, B).focus();
    await select(page, B).selectOption("3");
    await expect(titles(page)).toHaveText([C.title, A.title, B.title]);
    await expect(select(page, B)).toBeFocused();
    await expect(announcement(page)).toHaveText("Beta: viktighet 3, nå nummer 3 i listen.");

    await page.reload();
    await expect(titles(page)).toHaveText([C.title, A.title, B.title]);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`axe in ${scheme}; 320 px: no horizontal scroll, select at least 44 px tall`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.reload();
      await expect(titles(page)).toHaveCount(3);
      expect(await axeBlocking(page)).toEqual([]);
      await page.setViewportSize({ width: 320, height: 700 });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      const box = (await select(page, A).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      expect(await axeBlocking(page)).toEqual([]);
    });
  }
});

test("flag off: no importance select, order by last practised only", async ({ page }) => {
  test.skip(features.importance, "importance is on");
  await seedConsent(page, "accepted");
  await seed(page, [A, B, C]);
  await openStart(page);
  await expect(titles(page)).toHaveText([A.title, C.title, B.title]);
  await expect(page.locator("main select")).toHaveCount(0);
});
