import { test, expect } from '@playwright/test';

/*
 * Site-wide smoke tests. They locate elements by role, never by classes the blocks add,
 * so they should survive the redesign. Block behavior tests live next to these, one file
 * per block, and are written as each block is redesigned.
 */

// real published pages with stable URLs
const pages = [
  '/',
  '/blog/posts/aem-and-kotlin', // code in two languages, footnotes
  '/blog/posts/things-i-believe-about-ai', // long read with a quote
];

/**
 * Collects page errors, console errors and failed requests to our own origin.
 * @param {import('@playwright/test').Page} page
 * @returns {string[]} problems, filled in as the page runs
 */
function watchForProblems(page) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
  });
  page.on('response', (response) => {
    const pageOrigin = new URL(page.url() || response.url()).origin;
    const sameOrigin = new URL(response.url()).origin === pageOrigin;
    if (sameOrigin && response.status() >= 400) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

pages.forEach((path) => {
  test.describe(path, () => {
    test('loads without errors', { tag: '@any-width' }, async ({ page }) => {
      const problems = watchForProblems(page);
      const response = await page.goto(path);
      expect(response.ok()).toBe(true);
      await expect(page.getByRole('contentinfo')).not.toBeEmpty();
      expect(problems).toEqual([]);
    });

    test('has exactly one top-level heading', { tag: '@any-width' }, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    });

    test('every navigation link can be reached', async ({ page }) => {
      await page.goto(path);
      const nav = page.getByRole('banner').getByRole('navigation');
      const links = nav.getByRole('link');
      await expect(links.first()).toBeVisible();

      // below the desktop breakpoint the links sit behind a menu button
      const menuButton = nav.locator('button[aria-controls]');
      if (await menuButton.isVisible()) await menuButton.click();

      const count = await links.count();
      for (let i = 0; i < count; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await expect(links.nth(i)).toBeVisible();
      }
    });
  });
});
