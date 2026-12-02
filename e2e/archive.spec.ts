// Story 4.3: Arkiv (archive, restore, permanent delete; EXPERIENCE.md › Note Lifecycle, Focus management).
// 'Arkiver' on a 'Dine notater' row archives without a confirmation and shows the toast ('Angre' / 'Vis
// arkiv'); Arkiv restores or deletes; the delete dialog follows the 'Spør før notater slettes for godt'
// setting (Innstillinger › Sletting, or 'Ikke spør igjen'). A deleted Note leaves no record in any store. The
// Notes are seeded straight into IndexedDB; nothing here calls the Proxy. With features.archive off one test
// checks that no entry point exists.
import { expect, test, type Page } from "@playwright/test";
import { features } from "../web/features";
import {
  axeBlocking,
  emptyStudySet,
  overflow,
  putRaw,
  readStore,
  seedConsent,
  seedNoteRecords,
  SETTINGS_KEY,
  type SeedNote,
} from "./seed";

const BRAND = "Torsas læringsassistent";
const LIST_H1 = "Dine notater";
const EMPTY_H1 = "Dine notater: ingen ennå";
const ARCHIVE_H1 = "Arkiv";
const MSG = {
  empty: "Arkivet er tomt. Notater du arkiverer, havner her.",
  undo: "Angre",
  show: "Vis arkiv",
  restore: "Gjenopprett",
  delete: "Slett for godt",
  cancel: "Avbryt",
  submit: "Slett",
  dontAsk: "Ikke spør igjen",
  warning: "Spør før notater slettes for godt",
};
const STORES = ["notes", "studySets", "conceptProgress", "rounds"] as const;

const hash = (c: string) => c.repeat(64);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};
const seedNote = (c: string, title: string, lastPractisedAt: string | null, extra: Partial<SeedNote> = {}): SeedNote => ({
  noteHash: hash(c),
  title,
  sourceType: "md",
  wordCount: 200,
  passages: [{ id: "p1", text: "Tekst." }],
  normalizationVersion: 1,
  currentCacheKey: `${extra.noteHash ?? hash(c)}:2:m`,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt,
  ...extra,
});

/** A is newest, then B, then C: the order on Start and in Arkiv. */
const A = seedNote("a", "Alfa", daysAgo(0));
const B = seedNote("b", "Beta", daysAgo(1));
const C = seedNote("c", "Gamma", daysAgo(2));

/** Seeds the whole settings object once per tab (as theme.spec.ts), so reloads see what the app stored. */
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

/** Each Note with its (empty) current Study Set, a progress row and a complete Round: records in every store. */
async function seed(page: Page, notes: SeedNote[]) {
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  for (const note of notes) {
    await seedNoteRecords(page, note, emptyStudySet(note.currentCacheKey), [
      { keyConceptId: "k-1", state: "known", lastShownAt: null, lastUsedQuizQuestionId: null },
    ]);
    await putRaw(page, "rounds", {
      schemaVersion: 1,
      roundId: `r-${note.noteHash}`,
      noteHash: note.noteHash,
      cacheKey: note.currentCacheKey,
      number: 1,
      review: false,
      conceptIds: [],
      itemIds: [],
      optionOrder: {},
      answers: [],
      status: "complete",
      startedAt: daysAgo(3),
      completedAt: daysAgo(3),
    });
  }
}

/** Every record of `noteHash` in the four stores, as { store: count }. */
async function recordCounts(page: Page, noteHash: string) {
  const counts: Record<string, number> = {};
  for (const store of STORES) {
    counts[store] = (await readStore(page, store)).filter((row) => row.noteHash === noteHash).length;
  }
  return counts;
}

const storedSettings = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, unknown>, SETTINGS_KEY);

const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const rows = (page: Page) => page.locator("main ul").first().getByRole("listitem");
const titleLink = (page: Page, note: SeedNote) => page.locator("main").getByRole("link", { name: note.title, exact: true });
const archiveButton = (page: Page, note: SeedNote) => page.getByRole("button", { name: `Arkiver ${note.title}`, exact: true });
const toast = (page: Page) => page.locator("[data-toast]");
const arkivRow = (page: Page, note: SeedNote) => rows(page).filter({ hasText: note.title });
const restoreButton = (page: Page, note: SeedNote) => arkivRow(page, note).getByRole("button", { name: MSG.restore, exact: true });
const deleteButton = (page: Page, note: SeedNote) => arkivRow(page, note).getByRole("button", { name: MSG.delete, exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const arkivStatus = (page: Page) => page.locator("main [role='status']");

async function openStart(page: Page) {
  await page.getByRole("link", { name: BRAND }).click();
  await expect(h1(page, LIST_H1)).toBeFocused();
}

async function openArchive(page: Page) {
  await page.goto("/arkiv");
  await expect(h1(page, ARCHIVE_H1)).toBeFocused();
}

test.describe("flag on", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!features.archive, "archive is off");
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("archive → 'Angre': focus rules, the toast, every record kept; then last and only row", async ({ page }) => {
    await seedConsent(page, "accepted");
    await seed(page, [A, B, C]);
    await openStart(page);
    await expect(rows(page).getByRole("link")).toHaveText([A.title, B.title, C.title]);
    await expect(toast(page)).toHaveText("");

    // Tab from the title link reaches 'Arkiver' (a sibling, ≥ 44 × 44 px); Story 4.2: with
    // features.importance on, the importance select is the Tab stop in between.
    await titleLink(page, B).focus();
    if (features.importance) await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(archiveButton(page, B)).toBeFocused();
    const box = (await archiveButton(page, B).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);

    // Middle row: focus on the next row's title link; the toast; every record stays, `archived` true.
    await page.keyboard.press("Enter");
    await expect(rows(page).getByRole("link")).toHaveText([A.title, C.title]);
    await expect(titleLink(page, C)).toBeFocused();
    await expect(toast(page)).toContainText(`${B.title} er arkivert.`);
    expect(await recordCounts(page, B.noteHash)).toEqual({ notes: 1, studySets: 1, conceptProgress: 1, rounds: 1 });
    expect((await readStore(page, "notes")).find((n) => n.noteHash === B.noteHash)?.archived).toBe(true);

    // 'Angre' by keyboard: back in its place, its title focused, the toast says restore.done.
    await toast(page).getByRole("button", { name: MSG.undo }).focus();
    await page.keyboard.press("Enter");
    await expect(rows(page).getByRole("link")).toHaveText([A.title, B.title, C.title]);
    await expect(titleLink(page, B)).toBeFocused();
    await expect(toast(page)).toHaveText(`${B.title} er gjenopprettet.`);
    expect((await readStore(page, "notes")).find((n) => n.noteHash === B.noteHash)?.archived).toBe(false);

    // Last row → the previous row; a second archive names the second Note.
    await archiveButton(page, C).click();
    await expect(titleLink(page, B)).toBeFocused();
    await archiveButton(page, A).click();
    await expect(titleLink(page, B)).toBeFocused();
    await expect(toast(page)).toContainText(`${A.title} er arkivert.`);
    await expect(toast(page)).not.toContainText(C.title);

    // Only row → the empty state's h1; the 'Arkiv' link stays.
    await archiveButton(page, B).click();
    await expect(h1(page, EMPTY_H1)).toBeFocused();
    await expect(page.locator("main").getByRole("link", { name: ARCHIVE_H1, exact: true })).toBeVisible();
    await expect(toast(page)).toContainText(`${B.title} er arkivert.`);
  });

  test("archive → 'Vis arkiv' → restore: focus on the next 'Gjenopprett', then the h1; no Proxy call", async ({ page }) => {
    await seedConsent(page, "accepted");
    await seed(page, [A, B, C]);
    await openStart(page);
    const api: string[] = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.startsWith("/api/") && req.method() !== "GET") api.push(req.url());
    });
    await archiveButton(page, A).click();
    await expect(toast(page)).toContainText(`${A.title} er arkivert.`);
    await archiveButton(page, B).click();
    // Wait for B's toast: focusing 'Vis arkiv' in A's toast loses focus when B's toast replaces it.
    await expect(toast(page)).toContainText(`${B.title} er arkivert.`);
    await toast(page).getByRole("link", { name: MSG.show }).focus();
    await page.keyboard.press("Enter");
    await expect(h1(page, ARCHIVE_H1)).toBeFocused();
    await expect(page).toHaveTitle(`${ARCHIVE_H1} · ${BRAND}`);
    await expect(rows(page).locator("p:first-child")).toHaveText([A.title, B.title]);
    await expect(rows(page).getByRole("link")).toHaveCount(0);

    // Tab: 'Gjenopprett' → 'Slett for godt' within a row.
    await restoreButton(page, A).focus();
    await page.keyboard.press("Tab");
    await expect(deleteButton(page, A)).toBeFocused();

    await restoreButton(page, A).click();
    await expect(arkivStatus(page)).toHaveText(`${A.title} er gjenopprettet.`);
    await expect(restoreButton(page, B)).toBeFocused();
    await restoreButton(page, B).click();
    await expect(h1(page, ARCHIVE_H1)).toBeFocused();
    await expect(page.getByText(MSG.empty)).toBeVisible();
    expect(api).toEqual([]);

    await openStart(page);
    await expect(rows(page).getByRole("link")).toHaveText([A.title, B.title, C.title]);
  });

  test("delete: the dialog (focus 'Avbryt', Esc back to the trigger), 'Ikke spør igjen' + 'Slett' leaves no record; the next delete asks nothing", async ({ page }) => {
    await seedConsent(page, "accepted");
    await seed(page, [{ ...A, archived: true }, { ...B, archived: true }, C]);
    await openArchive(page);
    await expect(rows(page)).toHaveCount(2);

    const trigger = deleteButton(page, A);
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText(
      `Slette ${A.title} for godt? Notatet og fremgangen din blir borte.`,
    );
    await expect(dialog(page).getByRole("button", { name: MSG.cancel })).toBeFocused();
    // Focus is trapped.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await recordCounts(page, A.noteHash)).toEqual({ notes: 1, studySets: 1, conceptProgress: 1, rounds: 1 });

    await trigger.click();
    await dialog(page).getByLabel(MSG.dontAsk).check();
    await dialog(page).getByRole("button", { name: MSG.submit, exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(arkivStatus(page)).toHaveText(`${A.title} er slettet.`);
    await expect(restoreButton(page, B)).toBeFocused();
    expect(await recordCounts(page, A.noteHash)).toEqual({ notes: 0, studySets: 0, conceptProgress: 0, rounds: 0 });
    expect(await recordCounts(page, C.noteHash)).toEqual({ notes: 1, studySets: 1, conceptProgress: 1, rounds: 1 });
    expect((await storedSettings(page)).deleteWarning).toBe(false);

    // Warning off: deleted at once.
    await deleteButton(page, B).click();
    await expect(arkivStatus(page)).toHaveText(`${B.title} er slettet.`);
    await expect(dialog(page)).toHaveCount(0);
    await expect(h1(page, ARCHIVE_H1)).toBeFocused();
    expect(await recordCounts(page, B.noteHash)).toEqual({ notes: 0, studySets: 0, conceptProgress: 0, rounds: 0 });
  });

  test("a Note with a newer record is not deleted: the row stays, every record stays", async ({ page }) => {
    await seedSettings(page, { schemaVersion: 1, consent: "accepted", deleteWarning: false });
    await seed(page, [{ ...A, archived: true }]);
    await openArchive(page);
    // A newer Round appears after the list was read (another tab, newer code).
    await putRaw(page, "rounds", { schemaVersion: 2, roundId: "r-newer", noteHash: A.noteHash });
    await deleteButton(page, A).click();
    await expect(deleteButton(page, A)).toBeFocused();
    await expect(rows(page)).toHaveCount(1);
    await expect(arkivStatus(page)).toHaveText("");
    expect(await recordCounts(page, A.noteHash)).toEqual({ notes: 1, studySets: 1, conceptProgress: 1, rounds: 2 });
  });

  test("Innstillinger › Sletting: keyboard toggle, 'På' / 'Av', persists after reload, the next delete follows it", async ({ page }) => {
    await seedConsent(page, "accepted");
    await seed(page, [{ ...A, archived: true }, { ...B, archived: true }]);
    await page.reload();
    const section = page.getByRole("region", { name: "Sletting" });
    await expect(section.getByRole("heading", { level: 2, name: "Sletting" })).toBeVisible();
    const toggle = section.getByRole("switch", { name: MSG.warning });
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(section).toContainText("På");
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(section).toContainText("Av");
    await page.reload();
    await expect(page.getByRole("region", { name: "Sletting" }).getByRole("switch", { name: MSG.warning })).toHaveAttribute(
      "aria-checked",
      "false",
    );

    await openArchive(page);
    await deleteButton(page, A).click();
    await expect(arkivStatus(page)).toHaveText(`${A.title} er slettet.`);
    await expect(dialog(page)).toHaveCount(0);

    await page.goto("/innstillinger");
    await page.getByRole("switch", { name: MSG.warning }).click();
    await expect(page.getByRole("switch", { name: MSG.warning })).toHaveAttribute("aria-checked", "true");
    await openArchive(page);
    await deleteButton(page, B).click();
    await expect(dialog(page)).toBeVisible();
  });

  test("Demo Mode on: Arkiv lists only demo: Notes", async ({ page }) => {
    await seedSettings(page, { schemaVersion: 1, consent: "accepted", demoMode: true });
    const demo = seedNote("d", "Demonotat", null, { noteHash: `demo:${hash("d")}`, archived: true });
    await seed(page, [{ ...A, archived: true }, demo]);
    await openArchive(page);
    await expect(rows(page).locator("p:first-child")).toHaveText([demo.title]);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`axe in ${scheme}: Start with the toast, Arkiv and the dialog; 320 px without horizontal scroll`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await seedConsent(page, "accepted");
      await seed(page, [A, B, { ...C, archived: true }]);
      await openStart(page);
      await archiveButton(page, A).click();
      await expect(toast(page)).toContainText(`${A.title} er arkivert.`);
      expect(await axeBlocking(page)).toEqual([]);
      await page.setViewportSize({ width: 320, height: 700 });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      const toastBox = (await toast(page).boundingBox())!;
      expect(toastBox.x).toBeGreaterThanOrEqual(0);
      expect(toastBox.x + toastBox.width).toBeLessThanOrEqual(320);
      expect(await axeBlocking(page)).toEqual([]);

      await page.setViewportSize({ width: 1280, height: 800 });
      await openArchive(page);
      await expect(rows(page)).toHaveCount(2);
      expect(await axeBlocking(page)).toEqual([]);
      await page.setViewportSize({ width: 320, height: 700 });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      for (const name of [MSG.restore, MSG.delete]) {
        const target = (await rows(page).first().getByRole("button", { name, exact: true }).boundingBox())!;
        expect(target.height).toBeGreaterThanOrEqual(44);
      }
      expect(await axeBlocking(page)).toEqual([]);
      await deleteButton(page, A).click();
      await expect(dialog(page)).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(await axeBlocking(page)).toEqual([]);
    });
  }
});

test("flag off: no 'Arkiver', no 'Arkiv' link, no Sletting section, and /arkiv shows no Arkiv", async ({ page }) => {
  test.skip(features.archive, "archive is on");
  await seedConsent(page, "accepted");
  await seed(page, [A, { ...B, archived: true }]);
  await expect(page.getByRole("heading", { level: 2, name: "Sletting" })).toHaveCount(0);
  await openStart(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Arkiver / })).toHaveCount(0);
  await expect(page.getByRole("link", { name: ARCHIVE_H1, exact: true })).toHaveCount(0);
  await page.goto("/arkiv");
  await expect(h1(page, ARCHIVE_H1)).toHaveCount(0);
  await expect(page.getByRole("button", { name: MSG.restore })).toHaveCount(0);
});
