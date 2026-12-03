// Takes the README screenshot of Notatoversikt (Story 5.3) on the keyless test stack: the examiner path
// from e2e/demo.spec.ts (decline → Demovelger → Scrum sample → Notatoversikt → reference jump), served by
// the Proxy from proxy/fixtures/. Writes e2e/out/notatoversikt.png (mounted to .docs/screenshots/).
import path from "node:path";
import { expect, test } from "@playwright/test";

const OUT = path.resolve(__dirname, "..", "out", "notatoversikt.png");

test("README screenshot: Notatoversikt after a reference jump", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog", { name: "Før du starter" }).getByRole("button", { name: "Nei takk, vis demo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Velg et eksempelnotat" })).toBeFocused();

  await page.getByRole("button", { name: /^Smidig utvikling og Scrum/ }).click();
  await expect(page).toHaveURL(/\/notat\/demo(:|%3A)[0-9a-f]{64}$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Sammendrag" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: /^Kilde: P\d+$/ }).first().click();
  await expect(page.locator("mark")).toHaveCount(1);
  // The README caption and alt text name P5 and 0 %: fail rather than let a new image drift from them.
  await expect(page.getByText("Viser P5 fra sammendraget")).toBeVisible();
  await expect(page.locator("main p", { hasText: "Klar for eksamen" })).toContainText("Klar for eksamen 0 %");
  // The jump scrolls the window too; scroll it back so the top bar shows. The source panel keeps its own scroll.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator("mark")).toBeInViewport();
  await page.evaluate(() => document.fonts.ready);

  await page.screenshot({ path: OUT });
});
