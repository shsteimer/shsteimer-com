import { defineConfig, devices } from '@playwright/test';

/*
 * Behavior (E2E) tests in test/e2e: role-based, no visual assertions (see AGENTS.md).
 * BASE_URL: the site under test. Defaults to `aem up`; CI uses the PR's branch preview.
 */
const widths = [375, 768, 1080, 1400]; // one inside each breakpoint range (600 / 900 / 1200)

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: true,
  // previews rate-limit (HTTP 429), so keep concurrency low
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  // tests tagged @any-width check things that don't depend on the viewport; they run
  // once, at the widest width, to keep requests to the preview down
  projects: widths.map((width, i) => ({
    name: `${width}px`,
    grepInvert: i === widths.length - 1 ? undefined : /@any-width/,
    use: {
      ...devices['Desktop Chrome'],
      viewport: { width, height: 900 },
    },
  })),
});
