// Story 1.11: Notatoversikt with summary, Key Concepts and source panel (spec I/O & Edge-Case Matrix;
// FR-6, FR-10–12, NFR-6, NFR-7). Story 1.12's reference jump (FR-12, UX-DR10, UX-DR11) is at the end, then Story 3.1's 'Dine notater' (FR-25, FR-11), then Story 3.2's Readiness Score (FR-19, UX-DR5, UX-DR6). Records are seeded straight into IndexedDB; the only POST ('Prøv igjen'
// after err.noConcepts) is stubbed, so nothing reaches the provider.
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  axeBlocking,
  overflow,
  quote,
  readStore,
  emptyStudySet,
  seedConsent,
  seedNoteRecords,
  type SeedConceptProgress,
  type SeedNote,
  type SeedPassage,
  type SeedStudySet,
} from "./seed";
import { features } from "../web/features";

const MODEL = "anthropic/claude-haiku-5.5";
const PROMPT_VERSION = "2";
const BRAND = "Torsas læringsassistent";
const TITLE = "Forelesning 7 – normalformer";
const FILE_NAME = `${TITLE}.md`;
const MSG = {
  summary: "Sammendrag",
  concepts: "Nøkkelbegreper",
  notCovered: "ingen verifiserte elementer",
  start: "Start runde",
  panic: "Eksamen om en time",
  startHint: "Usikre begreper kommer først.",
  noConcepts: "Fant ingen nøkkelbegreper med verifisert kilde, så runden kan ikke starte.",
  retry: "Prøv igjen",
  generating: "Lager kort og quiz",
  missing: "Fant ikke notatet",
  study: "Studier",
  source: "Kilde",
};

const PASSAGES: SeedPassage[] = [
  "Normalisering er en metode for å organisere tabeller i en relasjonsdatabase slik at data ikke lagres dobbelt.",
  "Første normalform krever at hver celle i tabellen inneholder én enkelt verdi og at det ikke finnes gjentatte grupper.",
  "Andre normalform krever første normalform og at alle ikke-nøkkelattributter avhenger av hele primærnøkkelen.",
  "Tredje normalform fjerner transitive avhengigheter, slik at ikke-nøkkelattributter bare avhenger av nøkkelen.",
  "En funksjonell avhengighet betyr at verdien av ett attributt bestemmer verdien av et annet attributt entydig.",
  "Denormalisering brukes noen ganger bevisst for å gjøre spørringer raskere, på bekostning av mer redundans.",
  "Boyce-Codd normalform er en strengere variant av tredje normalform der hver determinant må være en kandidatnøkkel.",
].map((text, i) => ({ id: `p${i + 1}`, text }));

const NOTE_HASH = createHash("sha256")
  .update(PASSAGES.map((p) => p.text).join("\n\n"), "utf8")
  .digest("hex");
const CACHE_KEY = `${NOTE_HASH}:${PROMPT_VERSION}:${MODEL}`;

const NOTE: SeedNote = {
  noteHash: NOTE_HASH,
  title: TITLE,
  sourceType: "md",
  wordCount: 120,
  passages: PASSAGES,
  normalizationVersion: 1,
  currentCacheKey: CACHE_KEY,
  archived: false,
  importanceLevel: 2,
  lastPractisedAt: null,
};

/** Stored order is deliberately not rank order; "Denormalisering" (rank 4) is not covered. */
const CONCEPTS = [
  { name: "Tredje normalform", rank: 3, passage: 3 },
  { name: "Normalisering", rank: 1, passage: 0 },
  { name: "Første normalform", rank: 2, passage: 1 },
  { name: "Funksjonell avhengighet", rank: 5, passage: 4 },
  { name: "Denormalisering", rank: 4, passage: 5 },
];
const RANK_ORDER = [...CONCEPTS].sort((a, b) => a.rank - b.rank).map((c) => c.name);

function studySet({ language = "nb", covered = (name: string) => name !== "Denormalisering" } = {}): SeedStudySet {
  return {
    cacheKey: CACHE_KEY,
    model: MODEL,
    promptVersion: PROMPT_VERSION,
    language,
    summaryPoints: PASSAGES.slice(0, 5).map((p, i) => ({
      id: `sp${i + 1}`,
      text: `Sammendragspunkt ${i + 1}.`,
      passageId: p.id,
      quote: quote(p),
    })),
    concepts: CONCEPTS.map((c, i) => {
      const id = `k-${i + 1}`;
      const p = PASSAGES[c.passage];
      const isCovered = covered(c.name);
      return {
        id,
        name: c.name,
        centralityRank: c.rank,
        covered: isCovered,
        flashcards: isCovered ? [{ id: `${id}.fc1`, front: "Hva?", back: "Se kilden.", passageId: p.id, quote: quote(p) }] : [],
        quizQuestions: isCovered
          ? [{ id: `${id}.qq1`, question: "Hva?", options: ["A", "B", "C", "D"], correctIndex: 0, passageId: p.id, quote: quote(p) }]
          : [],
      };
    }),
  };
}

/** A raw Proxy StudySet whose Quotes pass the Quote Check (as in generate.spec.ts). */
function rawStudySetFor(passages: SeedPassage[]) {
  const usable = passages.slice(0, 6);
  return {
    concepts: usable.slice(0, 5).map((p, i) => ({
      name: `Begrep ${i + 1}`,
      centralityRank: i + 1,
      flashcards: [{ front: `Hva er begrep ${i + 1}?`, back: "Se kilden.", passageId: p.id, quote: quote(p) }],
      quizQuestions: [
        {
          question: `Hva gjelder begrep ${i + 1}?`,
          options: ["Alternativ A", "Alternativ B", "Alternativ C", "Alternativ D"],
          correctIndex: 0,
          passageId: p.id,
          quote: quote(p),
        },
      ],
    })),
    summaryPoints: usable.slice(0, 5).map((p, i) => ({ text: `Punkt ${i + 1}.`, passageId: p.id, quote: quote(p) })),
    language: "nb",
    model: MODEL,
    promptVersion: PROMPT_VERSION,
  };
}

async function openOverview(page: Page, set: SeedStudySet | null = studySet(), width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await seedConsent(page, "accepted");
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await seedNoteRecords(page, NOTE, set);
  await page.goto(`/notat/${NOTE_HASH}`);
}

const h1 = (page: Page) => page.getByRole("heading", { level: 1, name: TITLE });
const region = (page: Page) => page.getByRole("region", { name: `Kilde · ${FILE_NAME}` });
test("desktop: title, study panel and source panel side by side, source on the left, DOM main → aside", async ({ page }) => {
  await openOverview(page);
  await expect(h1(page)).toBeFocused();
  await expect(page).toHaveTitle(`${TITLE} · ${BRAND}`);
  await expect(page.getByRole("banner")).toContainText(TITLE);

  // Landmarks: header → main → aside, and the aside is a sibling of main.
  const dom = await page.evaluate(() => {
    const main = document.querySelector("main")!;
    const aside = document.querySelector("aside")!;
    return {
      order: [...document.body.querySelectorAll("header, main, aside")].map((el) => el.tagName.toLowerCase()),
      siblings: main.parentElement === aside.parentElement && main.nextElementSibling === aside,
    };
  });
  expect(dom).toEqual({ order: ["header", "main", "aside"], siblings: true });
  const aside = page.getByRole("complementary", { name: `Kilde: ${FILE_NAME}` });
  await expect(aside).toBeVisible();
  await expect(aside).toContainText(`Kilde · ${FILE_NAME}`);

  // Visual order: source panel left, study panel right, about 1 : 1.15.
  const mainBox = (await page.locator("main").boundingBox())!;
  const asideBox = (await aside.boundingBox())!;
  expect(asideBox.x + asideBox.width).toBeLessThanOrEqual(mainBox.x + 1);
  expect(mainBox.width / asideBox.width).toBeGreaterThan(1.1);
  expect(mainBox.width / asideBox.width).toBeLessThan(1.2);

  // Study panel: summary with Quote blocks and source references, then concepts by Centrality Rank.
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 2 })).toHaveText([MSG.summary, MSG.concepts]);
  await expect(main.locator("figure")).toHaveCount(5);
  await expect(main.locator("figure blockquote").first()).toHaveText(quote(PASSAGES[0]));
  await expect(main.locator("figure figcaption").first()).toHaveText("Kilde: P1");
  await expect(main.getByRole("link", { name: /Kilde/ })).toHaveCount(0);
  const concepts = main.locator("section").nth(1).getByRole("listitem");
  await expect(concepts).toHaveCount(5);
  for (const [i, name] of RANK_ORDER.entries()) await expect(concepts.nth(i)).toContainText(name);
  await expect(concepts.filter({ hasText: "Denormalisering" })).toContainText(MSG.notCovered);
  await expect(concepts.filter({ hasText: "Denormalisering" }).getByText("ny", { exact: true })).toHaveCount(0);
  await expect(main.getByText("ny", { exact: true })).toHaveCount(4);

  // 'Start runde' leads the study panel (D-25), enabled since Story 2.1 (round.spec.ts), with its hint,
  // and shows without scrolling.
  const start = page.getByRole("button", { name: MSG.start });
  await expect(start).not.toHaveAttribute("aria-disabled");
  await expect(start).toHaveAccessibleDescription(MSG.startHint);
  await expect(start).toBeInViewport();
  const startBox = (await start.boundingBox())!;
  const summaryBox = (await main.getByRole("heading", { level: 2, name: MSG.summary }).boundingBox())!;
  expect(startBox.y).toBeLessThan(summaryBox.y);

  // Generated content and Passage text carry the Study Set language; UI text stays bokmål.
  await expect(main.locator("blockquote p[lang]").first()).toHaveAttribute("lang", "nb");
  await expect(region(page).locator("p[lang=nb]")).toHaveCount(PASSAGES.length);

  // Source panel: one Passage per stored Passage, P-labels, programmatically focusable only.
  const passages = region(page).getByRole("listitem");
  await expect(passages).toHaveCount(PASSAGES.length);
  await expect(passages.first()).toHaveAttribute("tabindex", "-1");
  await expect(passages.first()).toHaveAttribute("id", "passage-p1");
  await expect(passages.nth(6)).toContainText("P7");
  const scroll = await region(page).evaluate((el) => getComputedStyle(el).overflowY);
  expect(scroll).toBe("auto");

  expect(await axeBlocking(page)).toEqual([]);
});

test("desktop Tab order: from the h1 the study panel comes first, then the source region as one Tab stop", async ({ page }) => {
  await openOverview(page);
  await expect(h1(page)).toBeFocused();
  // The first Tab on a screen goes to the skip link (Screen); start again from the h1.
  await page.keyboard.press("Tab");
  await h1(page).focus();
  // D-25: 'Start runde' first, then each Summary Point's "Kilde: Pn" button (Story 1.12) in reading order.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: MSG.start })).toBeFocused();
  // Story 4.6: with panicMode, 'Eksamen om en time' comes right after 'Start runde'.
  if (features.panicMode) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: MSG.panic, exact: true })).toBeFocused();
  }
  for (let i = 1; i <= 5; i++) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: `Kilde: P${i}` })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(region(page)).toBeFocused();
  await page.keyboard.press("Tab");
  const inAside = await page.evaluate(() => !!document.activeElement?.closest("aside"));
  expect(inAside).toBe(false);
});

test("mobile 390 px: tabs 'Studier' / 'Kilde' with manual activation; the inactive panel is hidden from AT", async ({ page }) => {
  await openOverview(page, studySet(), 390);
  await expect(h1(page)).toBeFocused();
  const studyTab = page.getByRole("tab", { name: MSG.study });
  const sourceTab = page.getByRole("tab", { name: MSG.source });
  await expect(studyTab).toHaveAttribute("aria-selected", "true");
  await expect(sourceTab).toHaveAttribute("aria-selected", "false");
  await expect(page.getByRole("banner")).toContainText(TITLE);

  // Status strip with the Note name at the top of 'Studier', then the Readiness Score + gap note (Story 3.2).
  const studyPanel = page.getByRole("tabpanel", { name: MSG.study });
  await expect(studyPanel.locator("p").first()).toHaveText(`${TITLE} Klar for eksamen 0 % 1 begrep uten verifiserte elementer`);
  await expect(region(page)).toHaveCount(0);
  await expect(page.getByRole("complementary")).toHaveCount(0);
  expect(await axeBlocking(page)).toEqual([]);

  // Arrow keys move focus only; nothing is activated.
  await studyTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(sourceTab).toBeFocused();
  await expect(studyTab).toHaveAttribute("aria-selected", "true");
  await expect(studyPanel).toBeVisible();
  await expect(region(page)).toHaveCount(0);

  await page.keyboard.press("Enter");
  await expect(sourceTab).toHaveAttribute("aria-selected", "true");
  await expect(region(page)).toBeVisible();
  await expect(page.getByRole("tabpanel", { name: MSG.study })).toHaveCount(0);
  await expect(page.getByRole("button", { name: MSG.start })).toHaveCount(0);
  expect(await axeBlocking(page)).toEqual([]);

  await page.keyboard.press("ArrowLeft");
  await expect(studyTab).toBeFocused();
  await page.keyboard.press("Space");
  await expect(studyTab).toHaveAttribute("aria-selected", "true");
  await expect(region(page)).toHaveCount(0);
});

for (const width of [320, 640]) {
  test(`no horizontal scroll at ${width} px${width === 640 ? " (1280 px at 200 % zoom)" : ""}, on both tabs`, async ({ page }) => {
    await openOverview(page, studySet(), width);
    await expect(h1(page)).toBeFocused();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("tab", { name: MSG.source }).click();
    await expect(region(page)).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test("none covered: err.noConcepts with 'Prøv igjen' instead of 'Start runde'; retry sends 1 POST and reloads the overview", async ({ page }) => {
  const posts: unknown[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/study-set")) posts.push(req.postDataJSON());
  });
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { keyConfigured: true, model: MODEL, provider: "OpenRouter", promptVersion: PROMPT_VERSION } }),
  );
  await page.route("**/api/study-set", (route) => route.fulfill({ json: rawStudySetFor(PASSAGES) }));
  const status = page.waitForResponse("**/api/status");
  await openOverview(page, studySet({ covered: () => false }));
  await status;
  await expect(h1(page)).toBeFocused();

  const alert = page.locator('main [role="alert"]');
  await expect(alert).toContainText(`Feil: ${MSG.noConcepts}`);
  await expect(alert.getByRole("button", { name: MSG.retry })).toBeVisible();
  await expect(page.getByRole("button", { name: MSG.start })).toHaveCount(0);
  await expect(page.getByText(MSG.notCovered)).toHaveCount(5);
  expect(await axeBlocking(page)).toEqual([]);

  await alert.getByRole("button", { name: MSG.retry }).click();
  // Genererer runs in place, from the stored Passages; then the overview reloads its records.
  await expect(page.getByRole("button", { name: MSG.start })).toBeVisible();
  await expect(h1(page)).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`/notat/${NOTE_HASH}$`));
  await expect(alert).toHaveCount(0);
  await expect(page.locator("main section").nth(1).getByRole("listitem").first()).toContainText("Begrep 1");
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ mode: "live", noteHash: NOTE_HASH, passages: PASSAGES });
});

test("demo Note, none covered: 'Prøv igjen' sends the bare Note Hash as mode demo and reloads /notat/demo:{hash}", async ({ page }) => {
  const DEMO_NOTE = `demo:${NOTE_HASH}`;
  const DEMO_CACHE_KEY = `demo:${CACHE_KEY}`;
  const posts: unknown[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/study-set")) posts.push(req.postDataJSON());
  });
  await page.route("**/api/study-set", (route) => route.fulfill({ json: rawStudySetFor(PASSAGES) }));
  await page.addInitScript(() => {
    if (sessionStorage.getItem("e2e-seeded")) return;
    sessionStorage.setItem("e2e-seeded", "1");
    localStorage.setItem("torsa.settings", JSON.stringify({ schemaVersion: 1, consent: "declined", demoMode: true }));
  });
  await page.goto("/innstillinger");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await seedNoteRecords(
    page,
    { ...NOTE, noteHash: DEMO_NOTE, currentCacheKey: DEMO_CACHE_KEY },
    { ...studySet({ covered: () => false }), cacheKey: DEMO_CACHE_KEY },
  );
  await page.goto(`/notat/${DEMO_NOTE}`);
  const alert = page.locator('main [role="alert"]');
  await expect(alert).toContainText(`Feil: ${MSG.noConcepts}`);

  await alert.getByRole("button", { name: MSG.retry }).click();
  await expect(page.getByRole("button", { name: MSG.start })).toBeVisible();
  await expect(h1(page)).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`/notat/demo(:|%3A)${NOTE_HASH}$`));
  await expect(alert).toHaveCount(0);
  expect(posts).toHaveLength(1);
  expect(posts[0]).toEqual({ mode: "demo", noteHash: NOTE_HASH, passages: [] });
  expect(NOTE_HASH).toMatch(/^[0-9a-f]{64}$/);
});

test("Study Set missing: the Note is reset and shows storage.reset (epic-3 retro item 17; it was note.missing)", async ({ page }) => {
  await openOverview(page, null);
  await expect(page.getByRole("heading", { level: 1, name: "Lagrede data kunne ikke leses og er tilbakestilt." })).toBeFocused();
  await expect(page.getByRole("complementary")).toHaveCount(0);
  expect(await readStore(page, "notes")).toEqual([]);
});

test("Study Set invalid: the Note is reset and shows storage.reset (Story 3.7; it was note.missing)", async ({ page }) => {
  const { concepts: _dropped, ...invalid } = studySet();
  void _dropped;
  await openOverview(page, invalid as SeedStudySet);
  await expect(page.getByRole("heading", { level: 1, name: "Lagrede data kunne ikke leses og er tilbakestilt." })).toBeFocused();
  expect(await readStore(page, "notes")).toEqual([]);
  expect(await readStore(page, "studySets")).toEqual([]);
});

test("language und: generated content and Passages get lang=\"\", axe stays clean", async ({ page }) => {
  await openOverview(page, studySet({ language: "und" }));
  await expect(h1(page)).toBeFocused();
  const langs = await page.evaluate(() =>
    [...document.querySelectorAll("main [lang], aside [lang]")].map((el) => el.getAttribute("lang")),
  );
  expect(langs.length).toBeGreaterThan(PASSAGES.length);
  expect(new Set(langs)).toEqual(new Set([""]));
  expect(await axeBlocking(page)).toEqual([]);
});

test("leaving the overview: 'Innstillinger' shows a banner without the Note title, no aside and no split layout", async ({ page }) => {
  await openOverview(page);
  await expect(h1(page)).toBeFocused();
  await expect(page.getByRole("banner")).toContainText(TITLE);

  await page.getByRole("link", { name: "Innstillinger" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Innstillinger" })).toBeFocused();
  await expect(page.getByRole("banner")).not.toContainText(TITLE);
  await expect(page.locator("aside")).toHaveCount(0);
  // main is centred with its 40rem max width again, as on the other single-column screens.
  const layout = await page.evaluate(() => {
    const main = document.querySelector("main")!;
    const box = main.getBoundingClientRect();
    return {
      display: getComputedStyle(main.parentElement!).display,
      left: Math.round(box.left),
      right: Math.round(document.documentElement.clientWidth - box.right),
      width: Math.round(box.width),
    };
  });
  expect(layout.display).not.toBe("grid");
  expect(layout.width).toBe(640);
  expect(Math.abs(layout.left - layout.right)).toBeLessThanOrEqual(1);
});

test("resizing: 1280 px shows the aside, 390 px switches to tabs, back to 1280 px shows the aside again", async ({ page }) => {
  await openOverview(page);
  await expect(h1(page)).toBeFocused();
  const aside = page.getByRole("complementary", { name: `Kilde: ${FILE_NAME}` });
  await expect(aside).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.getByRole("tab", { name: MSG.study })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: MSG.source })).toBeVisible();
  await expect(aside).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(aside).toBeVisible();
  await expect(region(page)).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
});

// ---- Story 1.12: reference jump ----

const RETURN_ACTION = "Tilbake til sammendraget";
const RETURN_HINT = "Trykk Esc for å gå tilbake.";
const ref = (page: Page, n: number) => page.getByRole("button", { name: `Kilde: P${n}` });
const passage = (page: Page, n: number) => page.locator(`#passage-p${n}`);
const returnAction = (page: Page) => page.getByRole("button", { name: RETURN_ACTION });

/** The jump's result for Passage n: one mark (the Quote), active rule, focus, hint and the return control. */
async function expectJumpedTo(page: Page, n: number) {
  const target = passage(page, n);
  const q = quote(PASSAGES[n - 1]);
  await expect(page.locator("mark")).toHaveCount(1);
  await expect(target.locator("mark")).toHaveText(q);
  await expect(target).toBeFocused();
  await expect(target).toHaveAttribute("data-active", "true");
  await expect(target).toHaveAccessibleDescription(RETURN_HINT);
  await expect(page.locator("[data-active]")).toHaveCount(1);
  // Screen-reader order: "Sitat start", the Quote, "Sitat slutt"; the Passage ID stays outside the mark.
  const text = (await target.textContent()) ?? "";
  expect(text.indexOf("Sitat start")).toBeGreaterThan(-1);
  expect(text.indexOf("Sitat start")).toBeLessThan(text.indexOf(q));
  expect(text.indexOf(q)).toBeLessThan(text.indexOf("Sitat slutt"));
  await expect(target.locator("mark")).not.toContainText(`P${n}`);
  await expect(page.getByText(`Viser P${n} fra sammendraget`)).toBeVisible();
  await expect(returnAction(page)).toBeVisible();
  const style = await target.evaluate((el) => {
    const mark = getComputedStyle(el.querySelector("mark")!);
    return { rule: getComputedStyle(el).borderLeftWidth, outline: mark.outlineWidth, outlineStyle: mark.outlineStyle };
  });
  expect(style).toEqual({ rule: "3px", outline: "2px", outlineStyle: "solid" });
}

test("jump, desktop: click 'Kilde: P2' highlights the Quote, focuses P2 and shows the return control", async ({ page }) => {
  await openOverview(page);
  await expect(page.locator("mark")).toHaveCount(0);
  await expect(returnAction(page)).toHaveCount(0);
  await ref(page, 2).click();
  await expectJumpedTo(page, 2);
  // The return control sits at the top of the source panel, above the scroll region.
  const control = (await returnAction(page).boundingBox())!;
  const regionBox = (await region(page).boundingBox())!;
  expect(control.y).toBeLessThan(regionBox.y);
  expect(await axeBlocking(page)).toEqual([]);
});

test("return: Enter jumps, Esc in the source panel returns to the exact reference; highlight and control stay", async ({ page }) => {
  await openOverview(page);
  await ref(page, 3).focus();
  await page.keyboard.press("Enter");
  await expectJumpedTo(page, 3);
  await page.keyboard.press("Escape");
  await expect(ref(page, 3)).toBeFocused();
  await expect(page.locator("mark")).toHaveCount(1);
  await expect(returnAction(page)).toBeVisible();

  // Esc outside the source panel does nothing.
  await h1(page).focus();
  await page.keyboard.press("Escape");
  await expect(h1(page)).toBeFocused();

  // The return control does the same as Esc.
  await ref(page, 1).click();
  await expectJumpedTo(page, 1);
  await returnAction(page).click();
  await expect(ref(page, 1)).toBeFocused();
});

test("second jump: only one highlight and one active Passage at a time", async ({ page }) => {
  await openOverview(page);
  await ref(page, 2).click();
  await expectJumpedTo(page, 2);
  await ref(page, 4).click();
  await expectJumpedTo(page, 4);
  await expect(passage(page, 2).locator("mark")).toHaveCount(0);
  await expect(passage(page, 2)).not.toHaveAttribute("data-active");
  await expect(passage(page, 2)).not.toHaveAttribute("aria-describedby");
  await expect(page.getByText("Viser P2 fra sammendraget")).toHaveCount(0);
});

test("mobile 390 px: the jump switches to 'Kilde'; returning switches to 'Studier' and focuses the reference", async ({ page }) => {
  await openOverview(page, studySet(), 390);
  const studyTab = page.getByRole("tab", { name: MSG.study });
  const sourceTab = page.getByRole("tab", { name: MSG.source });
  await ref(page, 3).click();
  await expect(sourceTab).toHaveAttribute("aria-selected", "true");
  await expectJumpedTo(page, 3);
  await expect(passage(page, 3)).toBeInViewport();
  expect(await axeBlocking(page)).toEqual([]);

  await returnAction(page).click();
  await expect(studyTab).toHaveAttribute("aria-selected", "true");
  await expect(ref(page, 3)).toBeFocused();
  await expect(ref(page, 3)).toBeInViewport();

  // Esc returns the same way.
  await ref(page, 5).click();
  await expect(sourceTab).toHaveAttribute("aria-selected", "true");
  await expectJumpedTo(page, 5);
  await page.keyboard.press("Escape");
  await expect(studyTab).toHaveAttribute("aria-selected", "true");
  await expect(ref(page, 5)).toBeFocused();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("reduced motion: the source region scrolls to the Passage instantly", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openOverview(page);
  await expect(h1(page)).toBeFocused();
  // Low enough that the region scrolls whatever the fonts (CI's differ from local), and polled because
  // the resize lays out asynchronously.
  await page.setViewportSize({ width: 1280, height: 240 });
  await expect
    .poll(() => region(page).evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(100);
  // Start with the region scrolled to the bottom, so P1 is out of view and the jump must scroll up.
  await region(page).evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const inRegion = () =>
    page.evaluate(() => {
      const area = document.querySelector<HTMLElement>("[role=region]")!.getBoundingClientRect();
      const target = document.querySelector<HTMLElement>("#passage-p1 mark, #passage-p1")!.getBoundingClientRect();
      return target.top >= area.top && target.bottom <= area.bottom;
    });
  expect(await inRegion()).toBe(false);
  await ref(page, 1).click();
  // One frame after the click: a smooth scroll would still be under way.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
  expect(await inRegion()).toBe(true);
  await expectJumpedTo(page, 1);
  await expect(returnAction(page)).toBeInViewport();
});

test("forced colors: the highlight uses Mark / MarkText with a CanvasText outline", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openOverview(page);
  await ref(page, 1).click();
  await expectJumpedTo(page, 1);
  const colors = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.forcedColorAdjust = "none";
    document.body.append(probe);
    const system = (value: string) => {
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    const expected = { bg: system("Mark"), fg: system("MarkText"), outline: system("CanvasText") };
    probe.remove();
    const mark = getComputedStyle(document.querySelector("mark")!);
    return { expected, actual: { bg: mark.backgroundColor, fg: mark.color, outline: mark.outlineColor } };
  });
  expect(colors.actual).toEqual(colors.expected);
});

test("a jump survives crossing 768 px, and activating a Passage moves none of its text", async ({ page }) => {
  await openOverview(page);
  await expect(h1(page)).toBeFocused();
  const textBox = () => passage(page, 2).locator("p").boundingBox();
  const before = (await textBox())!;
  await ref(page, 2).click();
  await expectJumpedTo(page, 2);
  const after = (await textBox())!;
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.width).toBeCloseTo(before.width, 0);

  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("tab", { name: MSG.source }).click();
  await expect(page.locator("mark")).toHaveCount(1);
  await expect(passage(page, 2).locator("mark")).toHaveText(quote(PASSAGES[1]));
  await returnAction(page).click();
  await expect(page.getByRole("tab", { name: MSG.study })).toHaveAttribute("aria-selected", "true");
  await expect(ref(page, 2)).toBeFocused();
});

test("'Prøv igjen' before /api/status answers (Epic 1 retrospective R5): Genererer waits for the status, then 1 POST", async ({ page }) => {
  const posts: unknown[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/study-set")) posts.push(req.postDataJSON());
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/status", async (route) => {
    await held;
    // A request from a page that has since navigated away cannot be fulfilled any more.
    await route
      .fulfill({ json: { keyConfigured: true, model: MODEL, provider: "OpenRouter", promptVersion: PROMPT_VERSION } })
      .catch(() => undefined);
  });
  await page.route("**/api/study-set", (route) => route.fulfill({ json: rawStudySetFor(PASSAGES) }));
  await openOverview(page, studySet({ covered: () => false }));
  await expect(h1(page)).toBeFocused();

  const alert = page.locator('main [role="alert"]');
  await alert.getByRole("button", { name: MSG.retry }).click();
  // Status still held: Genererer shows, nothing is sent and no err.noKey replaces it.
  await expect(page.getByRole("progressbar", { name: "Fremdrift" })).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(posts).toHaveLength(0);

  release();
  await expect(page.getByRole("button", { name: MSG.start })).toBeVisible();
  await expect(h1(page)).toBeFocused();
  expect(posts).toHaveLength(1);
});

// ---- Story 3.1: 'Dine notater' (FR-25, FR-11, NFR-6, NFR-7, UX-DR3, UX-DR5, UX-DR24, UX-DR29) ----

test.describe("'Dine notater' (Story 3.1)", () => {
  const LIST_H1 = "Dine notater";
  const EMPTY_H1 = "Dine notater: ingen ennå";
  const ADD_H2 = "Legg til et notat";
  const LONG_TITLE = "Oppsummering av hele pensum i databaser med normalisering, indekser, transaksjoner og B-trær";
  /** A seeded Note with an empty Study Set (item 17: a Note needs its set; no concepts = no score). */
  const other = (c: string, title: string, lastPractisedAt: string | null, extra: Partial<SeedNote> = {}): SeedNote => ({
    ...NOTE,
    noteHash: c.repeat(64),
    title,
    currentCacheKey: `${c.repeat(64)}:${PROMPT_VERSION}:${MODEL}`,
    lastPractisedAt,
    ...extra,
  });

  /** NOTE practised yesterday, B today, C (long title) never; plus an archived and a demo: Note, not listed. */
  async function openList(page: Page, width = 1280) {
    await page.setViewportSize({ width, height: 800 });
    await seedConsent(page, "accepted");
    await page.goto("/innstillinger");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const now = new Date();
    // Yesterday by the local calendar (not now − 24 h, which can stay on the same day across a DST change).
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    await seedNoteRecords(page, { ...NOTE, lastPractisedAt: yesterday.toISOString() }, studySet());
    for (const seeded of [
      other("b", "B-trær og indekser", now.toISOString()),
      other("c", LONG_TITLE, null),
      other("d", "Arkivert notat", now.toISOString(), { archived: true }),
      other("e", "Demonotat", null, {
        noteHash: `demo:${"e".repeat(64)}`,
        currentCacheKey: `demo:${"e".repeat(64)}:${PROMPT_VERSION}:${MODEL}`,
      }),
    ]) {
      await seedNoteRecords(page, seeded, emptyStudySet(seeded.currentCacheKey));
    }
    await page.getByRole("link", { name: BRAND }).click();
    await expect(listH1(page)).toBeFocused();
  }

  const listH1 = (page: Page) => page.getByRole("heading", { level: 1, name: LIST_H1, exact: true });
  const list = (page: Page) => page.locator("main ul").first();
  const rows = (page: Page) => list(page).getByRole("listitem");
  const rowLink = (page: Page, i: number) => rows(page).nth(i).getByRole("link");

  test("seeded Notes: h1, title, order, meta, 'Legg til et notat' under the list; axe clean at 1280 and 320 px", async ({ page }) => {
    await openList(page);
    await expect(page).toHaveTitle(`${LIST_H1} · ${BRAND}`);
    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).getByRole("link")).toHaveText(["B-trær og indekser", TITLE, LONG_TITLE]);
    // Story 3.2: only NOTE's Study Set has concepts, so only its meta carries the score and the gap note.
    await expect(rows(page).locator("p")).toHaveText([
      "Sist øvd i dag",
      "Sist øvd i går · Klar for eksamen 0 % · 1 begrep uten verifiserte elementer",
      "Ikke øvd ennå",
    ]);
    await expect(rowLink(page, 1)).toHaveAttribute("href", `/notat/${NOTE_HASH}`);
    await expect(rowLink(page, 2)).toHaveAttribute("title", LONG_TITLE);
    const h2 = page.getByRole("heading", { level: 2, name: ADD_H2 });
    await expect(h2).toBeVisible();
    const listBox = (await list(page).boundingBox())!;
    const h2Box = (await h2.boundingBox())!;
    const zoneBox = (await page.getByText("Slipp en fil her eller").boundingBox())!;
    expect(h2Box.y).toBeGreaterThan(listBox.y + listBox.height - 1);
    expect(zoneBox.y).toBeGreaterThan(h2Box.y);
    await expect(page.getByRole("link", { name: "Prøv demomodus" })).toBeVisible();
    expect(await axeBlocking(page)).toEqual([]);

    await page.setViewportSize({ width: 320, height: 800 });
    await expect(rows(page)).toHaveCount(3);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    // The long title is cut to one line with an ellipsis; every row is at least 44 px tall.
    const cut = await rowLink(page, 2).evaluate((el) => ({
      ellipsis: getComputedStyle(el).textOverflow,
      clipped: el.scrollWidth > el.clientWidth,
    }));
    expect(cut).toEqual({ ellipsis: "ellipsis", clipped: true });
    for (let i = 0; i < 3; i++) expect((await rows(page).nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await axeBlocking(page)).toEqual([]);
  });

  for (const width of [1280, 320]) {
    test(`keyboard at ${width} px: each row's link is a Tab stop with the focus ring around the row; Enter opens Notatoversikt`, async ({ page }) => {
      await openList(page, width);
      // Skip link → brand → 'Innstillinger' (or 'Mer' below 768 px) → the rows. Story 4.4: with
      // features.darkMode on, the theme toggle sits before 'Innstillinger' from 768 px.
      const topStops = width >= 768 && features.darkMode ? 4 : 3;
      for (let i = 0; i < topStops; i++) await page.keyboard.press("Tab");
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press("Tab");
        await expect(rowLink(page, i)).toBeFocused();
        const ring = await rowLink(page, i).evaluate((el) => {
          const after = getComputedStyle(el, "::after");
          const row = el.closest("li")!.getBoundingClientRect();
          const link = el.getBoundingClientRect();
          return { style: after.outlineStyle, width: after.outlineWidth, rowTallerThanLink: row.height > link.height };
        });
        expect(ring).toEqual({ style: "solid", width: "3px", rowTallerThanLink: true });
        // Story 4.2: with features.importance on, the importance select is the next Tab stop.
        if (features.importance) {
          await page.keyboard.press("Tab");
          await expect(rows(page).nth(i).getByRole("combobox", { name: /^Viktighet for / })).toBeFocused();
        }
        // Story 4.3: with features.archive on, 'Arkiver' follows.
        if (features.archive) {
          await page.keyboard.press("Tab");
          await expect(rows(page).nth(i).getByRole("button", { name: /^Arkiver / })).toBeFocused();
        }
      }
      await page.keyboard.press("Tab");
      await expect(page.getByLabel("Slipp en fil her eller velg fil")).toBeFocused();
      // Story 3.4: the paste text area and its button come after the drop zone.
      await page.keyboard.press("Tab");
      await expect(page.getByLabel("Lim inn tekst")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: "Lag kort og quiz" })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Prøv demomodus" })).toBeFocused();

      await rowLink(page, 1).focus();
      await page.keyboard.press("Enter");
      await expect(h1(page)).toBeFocused();
    });
  }

  test("click a row: Notatoversikt reads only IndexedDB (zero /api/ requests); the brand link comes back to the list", async ({ page }) => {
    await openList(page);
    const api: string[] = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.startsWith("/api/")) api.push(req.url());
    });
    await rows(page).nth(1).click();
    await expect(page).toHaveURL(new RegExp(`/notat/${NOTE_HASH}$`));
    await expect(h1(page)).toBeFocused();
    await expect(page.getByRole("heading", { level: 2, name: MSG.summary })).toBeVisible();
    expect(api).toEqual([]);

    await page.getByRole("link", { name: BRAND }).click();
    await expect(listH1(page)).toBeFocused();
    await expect(page).toHaveTitle(`${LIST_H1} · ${BRAND}`);
    await expect(rows(page)).toHaveCount(3);
    expect(api).toEqual([]);
  });

  test("empty DB, or only an archived Note: start.empty as the h1, no 'Legg til et notat'", async ({ page }) => {
    await seedConsent(page, "accepted");
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: EMPTY_H1 })).toBeFocused();
    await expect(page.getByRole("heading", { level: 2, name: ADD_H2 })).toHaveCount(0);

    await seedNoteRecords(page, { ...NOTE, archived: true }, studySet());
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: EMPTY_H1 })).toBeFocused();
    await expect(page.getByRole("heading", { level: 2, name: ADD_H2 })).toHaveCount(0);
    await expect(page.locator("main li")).toHaveCount(0);
  });
});

test.describe("Readiness Score (Story 3.2)", () => {
  const SCORE = "Klar for eksamen 50 %";
  const GAP = "1 begrep uten verifiserte elementer";
  const row = (keyConceptId: string, state: SeedConceptProgress["state"]): SeedConceptProgress => ({
    keyConceptId,
    state,
    lastShownAt: null,
    lastUsedQuizQuestionId: null,
  });
  /** 4 covered (k-1 and k-2 known), k-5 'Denormalisering' not covered; its row and a pruned concept's row are ignored. */
  const PROGRESS = [row("k-1", "known"), row("k-2", "known"), row("k-3", "shaky"), row("k-5", "known"), row("k-gone", "known")];

  async function open(page: Page, width: number, set: SeedStudySet = studySet(), progress = PROGRESS) {
    await page.setViewportSize({ width, height: 800 });
    await seedConsent(page, "accepted");
    await page.goto("/innstillinger");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await seedNoteRecords(page, NOTE, set, progress);
    await page.goto(`/notat/${NOTE_HASH}`);
    await expect(h1(page)).toBeFocused();
  }

  const headline = (page: Page) => page.locator("main p", { hasText: "Klar for eksamen" });
  const barScore = (page: Page) => page.getByRole("banner").getByText("Klar for eksamen");

  test("1280 px: the top bar shows score + gap note before 'Innstillinger'; the headline sits above 'Start runde'; axe clean", async ({ page }) => {
    await open(page, 1280);
    const banner = page.getByRole("banner");
    await expect(banner).toContainText(`${SCORE} ${GAP}`);
    await expect(barScore(page)).toBeVisible();
    await expect(banner.locator("strong")).toHaveText("50 %");
    const scoreBox = (await barScore(page).boundingBox())!;
    const settingsBox = (await banner.getByRole("link", { name: "Innstillinger" }).boundingBox())!;
    expect(scoreBox.x + scoreBox.width).toBeLessThanOrEqual(settingsBox.x);

    await expect(headline(page)).toHaveText(`${SCORE} ${GAP}`);
    const headlineBox = (await headline(page).boundingBox())!;
    const startBox = (await page.getByRole("button", { name: MSG.start }).boundingBox())!;
    expect(headlineBox.y + headlineBox.height).toBeLessThanOrEqual(startBox.y);
    expect(await axeBlocking(page)).toEqual([]);
  });

  test("390 px: the Status strip holds Note name + score + gap note; the top bar shows no score", async ({ page }) => {
    await open(page, 390);
    const strip = page.getByRole("tabpanel", { name: MSG.study }).locator("p").first();
    await expect(strip).toHaveText(`${TITLE} ${SCORE} ${GAP}`);
    await expect(barScore(page)).toBeHidden();
  });

  test("320 px: the strip wraps without horizontal scroll, the top bar holds no score; axe clean", async ({ page }) => {
    await open(page, 320);
    await expect(page.getByRole("tabpanel", { name: MSG.study }).locator("p").first()).toContainText(GAP);
    await expect(barScore(page)).toBeHidden();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(await axeBlocking(page)).toEqual([]);
  });

  test("zero eligible: no 'Klar for eksamen' in the top bar, the strip, the overview or the row", async ({ page }) => {
    await open(page, 1280, studySet({ covered: () => false }), []);
    await expect(page.getByText(MSG.noConcepts)).toBeVisible();
    await expect(page.getByText(/Klar for eksamen/)).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.getByRole("tab", { name: MSG.study })).toBeVisible();
    await expect(page.getByText(/Klar for eksamen/)).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("link", { name: BRAND }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dine notater", exact: true })).toBeFocused();
    await expect(page.locator("main li p")).toHaveText(["Ikke øvd ennå"]);
  });

  test("'Dine notater': the row meta joins label, score and gap note; axe clean at 1280 and 320 px", async ({ page }) => {
    await open(page, 1280);
    await page.getByRole("link", { name: BRAND }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dine notater", exact: true })).toBeFocused();
    await expect(page.locator("main li p")).toHaveText([`Ikke øvd ennå · ${SCORE} · ${GAP}`]);
    expect(await axeBlocking(page)).toEqual([]);
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(page.locator("main li p")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(await axeBlocking(page)).toEqual([]);
  });
});
