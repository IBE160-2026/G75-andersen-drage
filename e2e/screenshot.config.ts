// README screenshot (Story 5.3). Not a test: `playwright.config.ts` matches only `*.spec.ts`, so
// `scripts/test.sh` never picks up `*.shot.ts`. Run it with the screenshot command under "Kommandoer" in README.md.
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "screenshots",
  testMatch: "**/*.shot.ts",
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3000",
  },
  // Reduced motion makes the reference jump scroll at once, so the script can scroll the window back.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, colorScheme: "light", reducedMotion: "reduce" },
    },
  ],
});
