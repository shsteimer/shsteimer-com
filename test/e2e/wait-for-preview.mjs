/*
 * Waits until a branch preview serves this branch's code, so E2E tests in CI run against
 * the code under review and not an older sync. AEM Code Sync updates the preview a few
 * seconds after a push.
 *
 * Usage: node test/e2e/wait-for-preview.mjs <preview base URL> [base ref]
 * Compares every served file changed since the base ref (default origin/main) with the
 * preview, byte for byte. head.html is the exception: the pipeline moves its CSP meta tag into
 * a response header and gives each script a fresh nonce, so both sides are normalized first.
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const [baseUrl, baseRef = 'origin/main'] = process.argv.slice(2);
if (!baseUrl) {
  console.error('usage: wait-for-preview.mjs <preview base URL> [base ref]');
  process.exit(2);
}

// code that the site serves; everything else (tests, configs, docs) is in .hlxignore
const served = /^(blocks|scripts|styles|templates|icons|fonts|widgets|vendor\/[^/]+)\/|^(head|404)\.html$/;

const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=AM', `${baseRef}...HEAD`])
  .toString()
  .split('\n')
  .filter((path) => served.test(path));

const timeoutMs = 5 * 60 * 1000;
const started = Date.now();

/**
 * @param {string} html head.html as committed or as served
 * @returns {string} it without the CSP meta tag, nonce values or blank lines
 */
function normalizeHead(html) {
  return html
    .replace(/<meta\b[^>]*\bmove-to-http-header\b[^>]*>/s, '')
    .replace(/nonce="[^"]*"/g, 'nonce')
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim())
    .join('\n');
}

async function matches(path) {
  const response = await fetch(new URL(path, baseUrl), { cache: 'no-store' });
  if (!response.ok) return false;
  const [remote, local] = await Promise.all([
    response.arrayBuffer().then((buffer) => Buffer.from(buffer)),
    readFile(path),
  ]);
  if (path === 'head.html') return normalizeHead(remote.toString()) === normalizeHead(local.toString());
  return remote.equals(local);
}

let pending = changed;
while (pending.length > 0) {
  // eslint-disable-next-line no-await-in-loop
  const results = await Promise.all(pending.map(async (path) => [path, await matches(path)]));
  pending = results.filter(([, ok]) => !ok).map(([path]) => path);
  if (pending.length === 0) break;
  if (Date.now() - started > timeoutMs) {
    console.error(`preview at ${baseUrl} still serves old versions of:\n  ${pending.join('\n  ')}`);
    process.exit(1);
  }
  // eslint-disable-next-line no-await-in-loop
  await sleep(5000);
}
console.log(`preview at ${baseUrl} is up to date (${changed.length} changed files checked)`);
