#!/usr/bin/env node
/**
 * Bundles vendor dependencies into single-file browser ESM modules under vendor/.
 * Modeled on https://github.com/adobe/helix-tools-website/blob/main/vendor/vendor.js
 *
 * Runs automatically via postinstall, or manually with `npm run vendor`.
 * On Renovate PRs, CI commits the regenerated vendor/ output (see
 * .github/workflows/main.yaml), because Renovate cannot run postinstall itself.
 *
 * To add a dependency:
 *   1. Add it to `dependencies` in package.json and run `npm install`
 *   2. Add an entry to DEPS below
 *
 * Config shape:
 *   pkg    - npm package name (or ./vendor/... source entry) used as the esbuild entry point
 *   out    - output filename under vendor/
 *   assets - (optional) { from, to } files copied verbatim, e.g. stylesheets;
 *            `from` resolves against node_modules/, `to` against vendor/
 */

// build-time only; this script is never served
// eslint-disable-next-line import/no-extraneous-dependencies
import { build } from 'esbuild';
import {
  copyFile, mkdir, readdir, rm,
} from 'fs/promises';
import { dirname, join } from 'path';

// =============================================================================
// DEPS — update this when adding or changing vendored dependencies
// =============================================================================
const DEPS = [
  {
    // registers only the languages the site uses; see vendor/highlight/index.js
    pkg: './vendor/highlight/index.js',
    out: 'highlight/highlight.js',
    assets: [
      { from: 'highlight.js/styles/github-dark.min.css', to: 'highlight/github-dark.min.css' },
    ],
  },
];
// =============================================================================

const root = new URL('..', import.meta.url).pathname;
const vendorDir = join(root, 'vendor');

await mkdir(vendorDir, { recursive: true });

// Source entry points that live under vendor/ must survive the cleanup below.
const preserveSources = new Set(
  DEPS
    .filter(({ pkg }) => pkg.startsWith('./vendor/'))
    .map(({ pkg }) => join(root, pkg.slice(2))),
);

// Clean previously vendored output file-by-file so preserved sources survive.
const existing = await readdir(vendorDir, { withFileTypes: true });
await Promise.all(
  existing.filter((e) => e.isDirectory()).map(async (e) => {
    const dirPath = join(vendorDir, e.name);
    const entries = await readdir(dirPath);
    await Promise.all(entries.map(async (name) => {
      const filePath = join(dirPath, name);
      if (preserveSources.has(filePath)) return;
      await rm(filePath, { recursive: true, force: true });
    }));
  }),
);

await Promise.all(DEPS.map(async ({ pkg, out, assets = [] }) => {
  await build({
    entryPoints: [pkg],
    bundle: true,
    format: 'esm',
    outfile: join(vendorDir, out),
    platform: 'browser',
    minify: true,
    legalComments: 'inline',
    logLevel: 'warning',
  });
  await Promise.all(assets.map(async ({ from, to }) => {
    const dest = join(vendorDir, to);
    await mkdir(dirname(dest), { recursive: true });
    await copyFile(join(root, 'node_modules', from), dest);
  }));
  // eslint-disable-next-line no-console
  console.log(`vendored: ${pkg} → vendor/${out}${assets.length ? ` (+${assets.length} asset${assets.length > 1 ? 's' : ''})` : ''}`);
}));
