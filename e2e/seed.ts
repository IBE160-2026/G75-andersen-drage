// Shared e2e helpers: stored state (Consent, Notes, raw records), axe and layout checks, the main-scoped
// button locator and the Demo loop (epic-3 retro item 21: one copy each instead of one per spec).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { features } from "../web/features";

export const SETTINGS_KEY = "torsa.settings";

// Seeds a stored Consent decision before the first page script runs (spec 1.3, Code Map).
// The guard makes it a one-off per tab, so later reloads see what the app itself stored.
export async function seedConsent(page: Page, consent: "accepted" | "declined") {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("e2e-seeded")) return;
      sessionStorage.setItem("e2e-seeded", "1");
      localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, consent: value }));
    },
    [SETTINGS_KEY, consent] as const,
  );
}

// Story 1.11: a stored Note and Study Set, written straight to IndexedDB `torsa` (schemaVersion 1),
// with the same stores and key paths as web/storage/db.ts. Call after a page on the app's origin is open.
// Story 2.1 adds optional `conceptProgress` rows for the same Note.
export type SeedPassage = { id: string; text: string };
export type SeedNote = {
  noteHash: string;
  title: string;
  sourceType: "txt" | "md" | "docx" | "pdf" | "paste";
  wordCount: number;
  passages: SeedPassage[];
  normalizationVersion: number;
  currentCacheKey: string;
  archived: boolean;
  importanceLevel: number;
  lastPractisedAt: string | null;
};
export type SeedStudySet = Record<string, unknown> & { cacheKey: string };

/**
 * Epic-3 retro item 17: a valid Study Set with no concepts at `cacheKey`. A stored Note needs its current
 * set (a missing one resets the Note); with no concepts its row meta is the label alone, as without a set.
 */
export function emptyStudySet(cacheKey: string): SeedStudySet {
  return { cacheKey, model: "m", promptVersion: "2", language: "nb", summaryPoints: [], concepts: [] };
}

/** Story 2.1: one `conceptProgress` row (missing row = new). */
export type SeedConceptProgress = {
  keyConceptId: string;
  state: "new" | "shaky" | "known";
  lastShownAt: string | null;
  lastUsedQuizQuestionId: string | null;
};

export async function seedNoteRecords(
  page: Page,
  note: SeedNote,
  studySet: SeedStudySet | null,
  progress: SeedConceptProgress[] = [],
) {
  await page.evaluate(
    async ([note, studySet, progress]) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("torsa", 1);
        req.onupgradeneeded = (event) => {
          if (event.oldVersion >= 1) return;
          const keyPaths: Record<string, string | string[]> = {
            notes: "noteHash",
            studySets: "cacheKey",
            conceptProgress: ["noteHash", "keyConceptId"],
            rounds: "roundId",
          };
          for (const [name, keyPath] of Object.entries(keyPaths)) {
            req.result.createObjectStore(name, { keyPath }).createIndex("noteHash", "noteHash");
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(["notes", "studySets", "conceptProgress"], "readwrite");
        tx.objectStore("notes").put({ ...note, schemaVersion: 1 });
        if (studySet) tx.objectStore("studySets").put({ ...studySet, schemaVersion: 1, noteHash: note.noteHash });
        for (const row of progress) {
          tx.objectStore("conceptProgress").put({ ...row, schemaVersion: 1, noteHash: note.noteHash });
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("aborted"));
      });
      db.close();
    },
    [note, studySet, progress] as const,
  );
}

/** Story 2.1: every record in one IndexedDB store of `torsa`, as stored (Story 2.5: also `studySets`; Story 3.1: `notes`). */
export async function readStore(
  page: Page,
  store: "notes" | "conceptProgress" | "rounds" | "studySets",
): Promise<Record<string, unknown>[]> {
  return page.evaluate(async (store) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("torsa", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const req = db.transaction(store, "readonly").objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result as Record<string, unknown>[]);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }, store);
}

/**
 * Story 3.7: one record put as given (no schemaVersion added), to store an unreadable record. Creates the
 * stores as `seedNoteRecords` does when the app has not opened the database yet.
 */
export async function putRaw(page: Page, store: "notes" | "conceptProgress" | "rounds" | "studySets", value: Record<string, unknown>) {
  await page.evaluate(
    async ([store, value]) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("torsa", 1);
        req.onupgradeneeded = (event) => {
          if (event.oldVersion >= 1) return;
          const keyPaths: Record<string, string | string[]> = {
            notes: "noteHash",
            studySets: "cacheKey",
            conceptProgress: ["noteHash", "keyConceptId"],
            rounds: "roundId",
          };
          for (const [name, keyPath] of Object.entries(keyPaths)) {
            req.result.createObjectStore(name, { keyPath }).createIndex("noteHash", "noteHash");
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(store, "readwrite");
          tx.objectStore(store).put(value);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error ?? new Error("aborted"));
        });
      } finally {
        db.close();
      }
    },
    [store, value] as const,
  );
}

/** axe's serious and critical violations on the current page, one "rule: targets" line each (NFR-7). */
export async function axeBlocking(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** Horizontal overflow in px; `<= 0` means no horizontal scroll (the 320 px checks). */
export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** A button in `main` by its exact name, so the top bar's controls never match. */
export const mainButton = (page: Page, name: string) => page.locator("main").getByRole("button", { name, exact: true });

/**
 * Story 4.1: a button's text content with its aria-hidden Keyboard hint (`key`) appended while
 * features.shortcuts is on ('Hurtigtaster' defaults to on). Its accessible name stays `name`.
 */
export const withHint = (name: string, key: string) => (features.shortcuts ? `${name}${key}` : name);

/** The first 60 characters of a Passage: what a Quote shows for it. */
export const quote = (p: SeedPassage) => p.text.slice(0, 60);

/** Demovelger → the Scrum sample, generated from its Fixture by the Proxy (no key), then 'Start runde'. */
export async function startDemoRound(page: Page) {
  await page.goto("/demo");
  await page.getByRole("button", { name: /^Smidig utvikling og Scrum/ }).click();
  await expect(page.getByRole("heading", { name: "Sammendrag" })).toBeVisible({ timeout: 30_000 });
  await mainButton(page, "Start runde").click();
  await expect(page.getByRole("heading", { level: 1, name: "Runde 1" })).toBeFocused();
}

/**
 * Plays any open Round to Resultat without knowing its Items: every card 'Kunne det', every question option A.
 * Reads the counts from the headings, so it fits a Demo Round; round.spec.ts scripts its own seeded Round.
 */
export async function playRoundToResult(page: Page) {
  const first = page.getByRole("heading", { level: 2, name: /^Kort 1 av \d+$/ });
  await expect(first).toBeVisible();
  const cards = Number((await first.textContent())!.match(/av (\d+)/)![1]);
  for (let x = 1; x <= cards; x++) {
    await expect(page.getByRole("heading", { level: 2, name: `Kort ${x} av ${cards}` })).toBeVisible();
    await mainButton(page, "Snu kortet").click();
    await mainButton(page, "Kunne det").click();
  }
  const q1 = page.getByRole("heading", { level: 2, name: /^Spørsmål 1 av \d+$/ });
  await expect(q1).toBeFocused();
  const questions = Number((await q1.textContent())!.match(/av (\d+)/)![1]);
  for (let x = 1; x <= questions; x++) {
    await expect(page.getByRole("heading", { level: 2, name: `Spørsmål ${x} av ${questions}` })).toBeFocused();
    await page.locator("main ul").getByRole("button", { name: /^A / }).click();
    await expect(page.locator('main [aria-live="polite"]')).not.toHaveText("");
    await mainButton(page, x < questions ? "Neste spørsmål" : "Se resultatet").click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Resultat", exact: true })).toBeFocused();
  await expect(page.locator("main h1 + p")).toHaveText(new RegExp(`^\\d+ av ${questions} riktige$`));
}
