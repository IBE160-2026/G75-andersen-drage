// Story 3.6: Explain Simpler on the Flashcard back and the answered Quiz Question (FR-16, AD-3, AD-11,
// NFR-4, NFR-6, UX-DR12). /api/status and /api/simpler are stubbed with page.route; records are seeded
// straight into IndexedDB, so nothing reaches the provider.
import { createHash } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Request } from "@playwright/test";
import { seedConsent, seedNoteRecords, type SeedNote, type SeedPassage, type SeedStudySet } from "./seed";

const MODEL = "anthropic/claude-haiku-5.5";
const PROMPT_VERSION = "2";
const TITLE = "Forelesning 7 – normalformer";
const MSG = {
  start: "Start runde",
  reveal: "Snu kortet",
  known: "Kunne det",
  next: "Neste spørsmål",
  simpler: "Forklar enklere",
  pending: "Lager en enklere forklaring …",
  fail: "Fant ingen enklere forklaring med verifisert kilde. Her er sitatet fra notatet ditt.",
  study: "Studier",
  source: "Kilde",
};

const PASSAGES: SeedPassage[] = [
  "Normalisering er en metode for å organisere tabeller i en relasjonsdatabase slik at data ikke lagres dobbelt.",
  "Første normalform krever at hver celle i tabellen inneholder én enkelt verdi og at det ikke finnes gjentatte grupper.",
].map((text, i) => ({ id: `p${i + 1}`, text }));
const BARE_HASH = createHash("sha256")
  .update(PASSAGES.map((p) => p.text).join("\n\n"), "utf8")
  .digest("hex");
const quote = (p: SeedPassage) => p.text.slice(0, 60);
const CONCEPTS = [
  { id: "k-normalisering", name: "Normalisering", passage: 0 },
  { id: "k-forste", name: "Første normalform", passage: 1 },
];
const front = (id: string) => `Hva sier notatet om ${id}?`;
const OPTIONS = ["Svar null", "Svar en", "Svar to", "Svar tre"];

/** A long text with one unbroken word, so the result must wrap at 320 px. */
const EXPLANATION_TEXT =
  "Normalisering betyr at du rydder tabellene slik at hver opplysning bare står ett sted. " +
  "relasjonsdatabasenormaliseringsprosessgjennomgang";
const EXPLANATION_QUOTE = "slik at data ikke lagres dobbelt";

function records({ cards = true } = {}) {
  const cacheKey = `${BARE_HASH}:${PROMPT_VERSION}:${MODEL}`;
  const note: SeedNote = {
    noteHash: BARE_HASH,
    title: TITLE,
    sourceType: "md",
    wordCount: 40,
    passages: PASSAGES,
    normalizationVersion: 1,
    currentCacheKey: cacheKey,
    archived: false,
    importanceLevel: 2,
    lastPractisedAt: null,
  };
  const studySet: SeedStudySet = {
    cacheKey,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    language: "nb",
    summaryPoints: PASSAGES.map((p, i) => ({ id: `sp${i + 1}`, text: `Punkt ${i + 1}.`, passageId: p.id, quote: quote(p) })),
    concepts: CONCEPTS.map((c, i) => {
      const p = PASSAGES[c.passage];
      return {
        id: c.id,
        name: c.name,
        centralityRank: i + 1,
        covered: true,
        flashcards: cards ? [{ id: `${c.id}.fc1`, front: front(c.id), back: "Se kilden.", passageId: p.id, quote: quote(p) }] : [],
        quizQuestions: [{ id: `${c.id}.qq1`, question: `Hva er riktig om ${c.id}?`, options: OPTIONS, correctIndex: 1, passageId: p.id, quote: quote(p) }],
      };
    }),
  };
  return { note, studySet };
}

type SimplerBody = { mode: string; noteHash: string; itemId: string; passage: SeedPassage | null; item: unknown };

/**
 * Stubs /api/status (key configured, so the live gate opens) and /api/simpler. Each answer waits for
 * `release()`, so the pending state can be checked; `requests` lists every /api/simpler body.
 */
async function stubApi(page: Page, respond: (body: SimplerBody) => { status: number; json: unknown }) {
  const requests: SimplerBody[] = [];
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { keyConfigured: true, model: MODEL, provider: "OpenRouter", promptVersion: PROMPT_VERSION } }),
  );
  await page.route("**/api/simpler", async (route) => {
    const body = route.request().postDataJSON() as SimplerBody;
    requests.push(body);
    await released;
    await route.fulfill(respond(body));
  });
  return { requests, release };
}

const success = (body: SimplerBody) => ({
  status: 200,
  json: { text: EXPLANATION_TEXT, passageId: body.passage?.id ?? "p1", quote: EXPLANATION_QUOTE, language: "nb", model: MODEL, promptVersion: "1" },
});

async function openRound(page: Page, { width = 1280, cards = true } = {}) {
  await page.setViewportSize({ width, height: 800 });
  await seedConsent(page, "accepted");
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const { note, studySet } = records({ cards });
  await seedNoteRecords(page, note, studySet);
  const status = page.waitForResponse("**/api/status");
  await page.goto(`/notat/${BARE_HASH}`);
  await status;
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeFocused();
  await page.getByRole("button", { name: MSG.start }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Runde 1" })).toBeFocused();
}

async function axeBlocking(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const button = (page: Page, name: string) => page.locator("main").getByRole("button", { name, exact: true });
const simplerButton = (page: Page) => button(page, MSG.simpler);
const explanation = (page: Page) => page.locator("main").getByText(EXPLANATION_TEXT, { exact: true });
const pendingLine = (page: Page) => page.locator("main").getByRole("status").filter({ hasText: MSG.pending });

/** Counts the /api/simpler requests the page sends (stubbed or not). */
function countSimplerRequests(page: Page) {
  const seen: Request[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/simpler") seen.push(request);
  });
  return seen;
}

test("Flashcard back: Tab reaches 'Forklar enklere' after the marks; one press = one request, pending in place, then the explanation with its Quote and 'Kilde: P1'; axe clean", async ({ page }) => {
  const api = await stubApi(page, success);
  await openRound(page);
  const card = page.getByRole("region", { name: "Kort 1 av 2" });
  await expect(simplerButton(page)).toHaveCount(0); // front: no button
  await button(page, MSG.reveal).click();

  await expect(simplerButton(page).locator("xpath=..").getByRole("button")).toHaveText(["Kunne det ikke", MSG.known, MSG.simpler]);
  await button(page, MSG.known).focus();
  await page.keyboard.press("Tab");
  await expect(simplerButton(page)).toBeFocused();
  const ring = await simplerButton(page).evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(ring).not.toBe("none");
  expect(api.requests).toHaveLength(0);

  await page.keyboard.press("Enter");
  await expect(pendingLine(page)).toBeVisible();
  await expect(simplerButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(simplerButton(page)).toBeFocused();
  await page.keyboard.press("Enter"); // a press while pending sends nothing
  // force: Playwright would otherwise wait for the aria-disabled button to become enabled.
  await simplerButton(page).click({ force: true });
  expect(api.requests).toHaveLength(1);
  expect(api.requests[0]).toEqual({
    mode: "live",
    noteHash: BARE_HASH,
    itemId: "k-normalisering.fc1",
    passage: PASSAGES[0],
    item: { question: front("k-normalisering"), answer: "Se kilden.", quote: quote(PASSAGES[0]) },
  });

  api.release();
  await expect(explanation(page)).toBeVisible();
  await expect(explanation(page)).toHaveAttribute("lang", "nb");
  await expect(pendingLine(page)).toHaveCount(0);
  const figure = card.locator("figure").last();
  await expect(figure.locator("blockquote")).toHaveText(EXPLANATION_QUOTE);
  await expect(figure.getByRole("button")).toHaveText("Kilde: P1");
  await expect(simplerButton(page)).toBeFocused();
  await expect(simplerButton(page)).not.toHaveAttribute("aria-disabled");
  expect(api.requests).toHaveLength(1);
  expect(await axeBlocking(page)).toEqual([]);
});

test("Quote failure: simpler.fail with the card's own Quote", async ({ page }) => {
  const api = await stubApi(page, (body) => ({
    status: 200,
    json: { ...success(body).json, quote: "denne setningen står ikke i notatet i det hele tatt" },
  }));
  await openRound(page);
  await button(page, MSG.reveal).click();
  await simplerButton(page).click();
  api.release();
  const alert = page.locator("main").getByRole("alert");
  await expect(alert).toContainText(MSG.fail);
  const card = page.getByRole("region", { name: "Kort 1 av 2" });
  await expect(card.locator("figure").last().locator("blockquote")).toHaveText(quote(PASSAGES[0]));
  await expect(explanation(page)).toHaveCount(0);
  await expect(simplerButton(page)).toBeFocused();
});

test("a 504 from the Proxy: simpler.fail, one request, no retry", async ({ page }) => {
  const api = await stubApi(page, () => ({ status: 504, json: { code: "simpler.fail" } }));
  await openRound(page);
  await button(page, MSG.reveal).click();
  await simplerButton(page).click();
  api.release();
  await expect(page.locator("main").getByRole("alert")).toContainText(MSG.fail);
  expect(api.requests).toHaveLength(1);
});

test("no request without a press; the next Item and a reload drop the explanation", async ({ page }) => {
  const seen = countSimplerRequests(page);
  const api = await stubApi(page, success);
  await openRound(page);
  await button(page, MSG.reveal).click();
  await expect(simplerButton(page)).toBeVisible();
  expect(seen).toHaveLength(0);

  await simplerButton(page).click();
  api.release();
  await expect(explanation(page)).toBeVisible();

  await button(page, MSG.known).click();
  await expect(page.getByRole("heading", { level: 2, name: "Kort 2 av 2" })).toBeFocused();
  await button(page, MSG.reveal).click();
  await expect(simplerButton(page)).toBeVisible();
  await expect(explanation(page)).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Runde 1" })).toBeFocused();
  await button(page, MSG.reveal).click();
  await expect(simplerButton(page)).toBeVisible();
  await expect(explanation(page)).toHaveCount(0);
  expect(seen).toHaveLength(1);
});

test("320 px, answered Quiz Question: the button before 'Neste spørsmål', ≥ 44 px; the result wraps; it survives the 'Kilde' tab; axe clean", async ({ page }) => {
  const api = await stubApi(page, success);
  await openRound(page, { width: 320, cards: false });
  await expect(simplerButton(page)).toHaveCount(0); // unanswered: no button
  await page.locator("main ul button").first().click();
  await expect(button(page, MSG.next)).toBeVisible();

  const region = page.getByRole("region", { name: "Spørsmål 1 av 2" });
  const actions = simplerButton(page).locator("xpath=..").getByRole("button");
  await expect(actions).toHaveText([MSG.simpler, MSG.next]);
  const box = await simplerButton(page).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  await simplerButton(page).click();
  await expect(pendingLine(page)).toBeVisible();
  api.release();
  await expect(explanation(page)).toBeVisible();
  expect(api.requests[0]).toMatchObject({ itemId: "k-normalisering.qq1", item: { answer: "Svar en" } });
  await expect(region.locator("figure").last().getByRole("button")).toHaveText("Kilde: P1");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(await axeBlocking(page)).toEqual([]);

  await page.getByRole("tab", { name: MSG.source }).click();
  await expect(region).toHaveCount(0);
  await page.getByRole("tab", { name: MSG.study }).click();
  await expect(explanation(page)).toBeVisible();
  expect(api.requests).toHaveLength(1);
});
