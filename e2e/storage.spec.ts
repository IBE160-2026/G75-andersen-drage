// Story 3.7: robust storage (FR-21, AD-10, NFR-8, UX-DR32). Without IndexedDB, and after a quota error, the
// app runs on memory, shows `storage.unavailable` in a strip under the top bar and the study loop keeps
// working; an unreadable Note is reset with `storage.reset`; `storage.warning` shows once after Consent and
// stays in Innstillinger › Lagring. Generation is served by the Proxy from its Demo Fixtures (no key).
// Story 4.5: export and import in Lagring (the "Story 4.5" block at the end; runs with features.exportImport).
// Epic-4 retro item 23: V2 (non-default level, lastPractisedAt and an active Panic Round survive the round trip)
// and D-41 (an import over an archived Note lands in 'Dine notater' with the file's level).
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  axeBlocking,
  mainButton,
  overflow,
  playRoundToResult,
  emptyStudySet,
  putRaw,
  readStore,
  seedConsent,
  seedNoteRecords,
  startDemoRound,
  type SeedNote,
} from "./seed";
import { noteHash } from "../web/core/noteHash";
import type { RawStudySet } from "../web/core/types";
import { verifyStudySet } from "../web/core/verifyStudySet";
import { features } from "../web/features";

const MSG = {
  unavailable: "Fremgangen din lagres ikke.",
  reset: "Lagrede data kunne ikke leses og er tilbakestilt.",
  warning: "Noen nettlesere sletter lagrede data etter en tid, eller når et privat vindu lukkes.",
  notes: "Dine notater",
};

/** The strip: the status region between the header and main that holds `storage.unavailable`. */
const strip = (page: Page) => page.getByRole("status").filter({ hasText: MSG.unavailable });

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
  await playRoundToResult(page);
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
  await mainButton(page, "Snu kortet").click();
  await mainButton(page, "Kunne det").click();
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

test("an unreadable Note (unknown older schemaVersion) is reset on Start with storage.reset; the other Note stays", async ({ page }) => {
  await seedConsent(page, "accepted");
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const good = note("a".repeat(64), "Godt notat");
  const bad = note("b".repeat(64), "Ødelagt notat");
  await seedNoteRecords(page, good, emptyStudySet(good.currentCacheKey));
  await seedNoteRecords(page, bad, emptyStudySet(bad.currentCacheKey));
  // Epic-3 retro item 17 (D-35): a newer version (2 and up) is skipped, not reset; 0 has no migration step.
  await putRaw(page, "notes", { ...bad, schemaVersion: 0 });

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

// Story 4.5 (FR-22): export and import in Innstillinger › Lagring, behind features.exportImport. A live Note
// whose Study Set passes `verifyStudySet` is seeded with progress and a Round; the round trip goes through
// a real download and `setInputFiles`, and the stores are compared with `readStore` before and after.
test.describe("Story 4.5", () => {
  const STORE_NAMES = ["notes", "studySets", "conceptProgress", "rounds"] as const;
  const TITLE = "Uke 3 – SQL";
  const EXPORT_MSG = {
    name: "Notat",
    export: "Eksporter",
    empty: "Du har ingen notater å eksportere ennå.",
    import: "Importer fil",
    done: `${TITLE} er importert.`,
    invalid: "Filen kunne ikke importeres. Fremgangen din er ikke endret.",
  };

  const passages = [1, 2, 3, 4, 5].map((n) => ({
    id: `p${n}`,
    text: `Avsnitt ${n} forklarer tema nummer ${n} grundig. Det er skrevet for studenten som leser.`,
  }));
  const quoteOf = (n: number) => `Avsnitt ${n} forklarer tema nummer ${n} grundig.`;
  const hash = noteHash(passages);
  const raw: RawStudySet = {
    concepts: [1, 2, 3, 4, 5].map((n) => ({
      name: `Begrep ${n}`,
      centralityRank: n,
      flashcards: [{ front: `Forside ${n}`, back: `Bakside ${n}`, passageId: `p${n}`, quote: quoteOf(n) }],
      quizQuestions: [
        { question: `Spørsmål ${n}`, options: ["Alfa", "Beta", "Gamma", "Delta"], correctIndex: 0, passageId: `p${n}`, quote: quoteOf(n) },
      ],
    })),
    summaryPoints: [1, 2, 3, 4, 5].map((n) => ({ text: `Punkt ${n}`, passageId: `p${n}`, quote: quoteOf(n) })),
    language: "nb",
    model: "m",
    promptVersion: "2",
  };

  /** V2: the seeded Note's level, away from the default 2 so a dropped field shows. */
  const LEVEL = 3;

  /**
   * A live Note practised today (level 3), with a Readiness (two concepts known), a complete Round and an
   * active Panic Round.
   */
  async function seedPractisedNote(page: Page) {
    const verified = verifyStudySet(raw, passages);
    if (!verified.ok) throw new Error("the seeded set must verify");
    const now = new Date().toISOString();
    const seeded: SeedNote = {
      ...note(hash, TITLE),
      passages,
      wordCount: 75,
      lastPractisedAt: now,
      importanceLevel: LEVEL,
      currentCacheKey: verified.set.cacheKey,
    };
    await seedNoteRecords(page, seeded, verified.set, [
      { keyConceptId: "k-begrep-1", state: "known", lastShownAt: now, lastUsedQuizQuestionId: "k-begrep-1.qq1" },
      { keyConceptId: "k-begrep-2", state: "known", lastShownAt: now, lastUsedQuizQuestionId: null },
      { keyConceptId: "k-begrep-3", state: "shaky", lastShownAt: now, lastUsedQuizQuestionId: null },
    ]);
    await putRaw(page, "rounds", {
      schemaVersion: 1,
      roundId: "r-eksport",
      noteHash: hash,
      cacheKey: verified.set.cacheKey,
      number: 1,
      review: false,
      conceptIds: ["k-begrep-1"],
      itemIds: ["k-begrep-1.fc1", "k-begrep-1.qq1"],
      optionOrder: { "k-begrep-1.qq1": [1, 0, 3, 2] },
      answers: [
        { itemId: "k-begrep-1.fc1", knew: true, answeredAt: now },
        { itemId: "k-begrep-1.qq1", choice: 0, answeredAt: now },
      ],
      status: "complete",
      startedAt: now,
      completedAt: now,
    });
    await putRaw(page, "rounds", {
      schemaVersion: 1,
      roundId: "r-panikk",
      noteHash: hash,
      cacheKey: verified.set.cacheKey,
      number: 2,
      review: false,
      conceptIds: ["k-begrep-2"],
      itemIds: ["k-begrep-2.fc1", "k-begrep-2.qq1"],
      optionOrder: { "k-begrep-2.qq1": [2, 3, 0, 1] },
      answers: [{ itemId: "k-begrep-2.fc1", knew: false, answeredAt: now }],
      status: "active",
      startedAt: now,
      completedAt: null,
      panic: true,
    });
  }

  const allStores = async (page: Page) =>
    Object.fromEntries(await Promise.all(STORE_NAMES.map(async (name) => [name, await readStore(page, name)] as const)));

  /** Empties every store, as a browser that deleted the site's data (the database itself stays). */
  async function clearStores(page: Page) {
    await page.evaluate(async (names) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("torsa", 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(names, "readwrite");
          for (const name of names) tx.objectStore(name).clear();
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error ?? new Error("aborted"));
        });
      } finally {
        db.close();
      }
    }, [...STORE_NAMES]);
  }

  const lagring = (page: Page) => page.getByRole("region", { name: "Lagring" });

  /** 'Eksporter' through a real download: the suggested file name and the file's text. */
  async function exportViaUi(page: Page) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      lagring(page).getByRole("button", { name: EXPORT_MSG.export, exact: true }).click(),
    ]);
    return { name: download.suggestedFilename(), text: readFileSync(await download.path()).toString("utf8") };
  }

  const importFile = (page: Page, text: string) =>
    lagring(page)
      .locator('input[type="file"]')
      .setInputFiles({ name: `${TITLE}.json`, mimeType: "application/json", buffer: Buffer.from(text, "utf8") });

  test("flag off: Lagring shows only storage.warning", async ({ page }) => {
    test.skip(features.exportImport, "exportImport is on");
    await seedConsent(page, "accepted");
    await page.goto("/innstillinger");
    await expect(lagring(page).getByText(MSG.warning)).toBeVisible();
    await expect(lagring(page).locator("select, button, input")).toHaveCount(0);
  });

  test("round trip: export, delete, import restores every store; Tab order; import.done; 'Dine notater' shows it; axe clean", async ({ page }) => {
    test.skip(!features.exportImport, "exportImport is off");
    await seedConsent(page, "accepted");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/innstillinger");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await seedPractisedNote(page);
    await page.reload();

    const picker = lagring(page).getByRole("combobox", { name: EXPORT_MSG.name });
    await expect(picker).toHaveValue(hash);
    await expect(picker.locator("option")).toHaveText([TITLE]);
    // Tab order: the picker, 'Eksporter', then 'Importer fil'.
    await picker.focus();
    await page.keyboard.press("Tab");
    await expect(lagring(page).getByRole("button", { name: EXPORT_MSG.export, exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(lagring(page).getByRole("button", { name: EXPORT_MSG.import, exact: true })).toBeFocused();
    expect(await axeBlocking(page)).toEqual([]);

    const before = await allStores(page);
    const file = await exportViaUi(page);
    expect(file.name).toBe(`${TITLE}.json`);
    const parsed = JSON.parse(file.text);
    expect(parsed).toMatchObject({ format: "torsa-export", exportVersion: 1 });
    expect(parsed.rounds).toHaveLength(2);

    await clearStores(page);
    await page.reload();
    await expect(lagring(page).getByText(EXPORT_MSG.empty)).toBeVisible();
    await expect(lagring(page).getByRole("combobox")).toHaveCount(0);

    await importFile(page, file.text);
    await expect(lagring(page).getByRole("status")).toHaveText(EXPORT_MSG.done);
    await expect(lagring(page).getByRole("combobox", { name: EXPORT_MSG.name })).toHaveValue(hash);
    expect(await allStores(page)).toEqual(before);
    // V2: each user field survives, field by field.
    const [stored] = (await readStore(page, "notes")) as Record<string, unknown>[];
    const seededNote = (before.notes as Record<string, unknown>[])[0];
    expect(stored).toMatchObject({ importanceLevel: LEVEL, lastPractisedAt: seededNote.lastPractisedAt, archived: false });
    expect(seededNote.lastPractisedAt).not.toBeNull();
    const panic = ((await readStore(page, "rounds")) as Record<string, unknown>[]).find((r) => r.roundId === "r-panikk");
    expect(panic).toMatchObject({ status: "active", panic: true });
    expect(await axeBlocking(page)).toEqual([]);
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(await axeBlocking(page)).toEqual([]);

    await page.goto("/");
    const row = page.locator("main ul").first().getByRole("listitem").filter({ has: page.getByRole("link", { name: TITLE }) });
    await expect(row.locator("p")).toHaveText(/^Sist øvd i dag · Klar for eksamen \d+ %$/);
  });

  test("D-41: an archived Note is listed and exported; importing over it lands in 'Dine notater' with the file's level", async ({ page }) => {
    test.skip(!features.exportImport, "exportImport is off");
    await seedConsent(page, "accepted");
    await page.goto("/innstillinger");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await seedPractisedNote(page);
    // Archived since, at another level: the file (level 3) must win and un-archive it.
    const [seededNote] = (await readStore(page, "notes")) as Record<string, unknown>[];
    await putRaw(page, "notes", { ...seededNote, archived: true, importanceLevel: 1 });
    await page.reload();

    const picker = lagring(page).getByRole("combobox", { name: EXPORT_MSG.name });
    await expect(picker).toHaveValue(hash);
    await expect(picker.locator("option")).toHaveText([TITLE]);
    const file = await exportViaUi(page);
    const parsed = JSON.parse(file.text);
    expect(parsed.note).toMatchObject({ archived: true, importanceLevel: 1 });
    parsed.note.importanceLevel = LEVEL;

    await importFile(page, JSON.stringify(parsed));
    await expect(lagring(page).getByRole("status")).toHaveText(EXPORT_MSG.done);
    const [stored] = (await readStore(page, "notes")) as Record<string, unknown>[];
    expect(stored).toMatchObject({ archived: false, importanceLevel: LEVEL });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: MSG.notes })).toBeVisible();
    await expect(page.locator(`select[data-row-importance="${hash}"]`)).toHaveValue(String(LEVEL));
  });

  test("a tampered file (one quote edited): import.invalid and every store unchanged", async ({ page }) => {
    test.skip(!features.exportImport, "exportImport is off");
    await seedConsent(page, "accepted");
    await page.goto("/innstillinger");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await seedPractisedNote(page);
    await page.reload();
    await expect(lagring(page).getByRole("combobox", { name: EXPORT_MSG.name })).toHaveValue(hash);

    const file = await exportViaUi(page);
    const tampered = JSON.parse(file.text);
    tampered.studySet.concepts[0].flashcards[0].quote = "Avsnitt 1 forklarer et helt annet tema.";
    // Progress the file would otherwise restore: if anything were written, the stores would differ.
    tampered.conceptProgress = [];
    const before = await allStores(page);

    await importFile(page, JSON.stringify(tampered));
    await expect(lagring(page).getByRole("status")).toHaveText(EXPORT_MSG.invalid);
    expect(await allStores(page)).toEqual(before);

    await importFile(page, "dette er ikke JSON");
    await expect(lagring(page).getByRole("status")).toHaveText(EXPORT_MSG.invalid);
    expect(await allStores(page)).toEqual(before);
  });
});
