#!/usr/bin/env node
/*
 * Launches the redesign's content: everything under /drafts/redesign/ in Source Bus goes to its
 * real path (/drafts/redesign/cv → /cv, /drafts/redesign/index → /, the sheets too).
 *
 *   node tools/launch.mjs check     dry run (default): what would change, and what's not ready
 *   node tools/launch.mjs stage     write each draft to its real path and preview it
 *   node tools/launch.mjs publish   publish the staged paths
 *
 * On the way, links into /drafts/redesign/ become site links, and the nav and footer metadata
 * that point draft pages at the draft fragments are dropped. stage and publish refuse while a
 * draft still has a placeholder ([label: …], [intro: …] and the like) unless given
 * --allow-placeholders. Drafts are never deleted.
 *
 * Launch order: stage, merge the code, publish. The token comes from DA_TOKEN, else from
 * da-auth-helper (see the da-auth skill). It is never printed.
 */
/* global process */
/* eslint-disable no-console, no-await-in-loop -- a command-line tool, one request at a time */
import { execFileSync } from 'node:child_process';

const API = 'https://api.aem.live/shsteimer/sites/shsteimer-com-sb';
const DRAFTS = 'drafts/redesign/';
const PLACEHOLDER = /\[(label|intro|photo|about|description|years|month year|job title|what the job|talk title|event|skills)\b[^\]]*\]/gi;

const [mode = 'check', ...flags] = process.argv.slice(2);
if (!['check', 'stage', 'publish'].includes(mode)) {
  console.error('usage: node tools/launch.mjs [check|stage|publish] [--allow-placeholders]');
  process.exit(2);
}

const token = process.env.DA_TOKEN
  || execFileSync('npx', ['-y', 'github:adobe-rnd/da-auth-helper', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const auth = { Authorization: `Bearer ${token}` };

async function api(method, path, body, type) {
  const resp = await fetch(`${API}/${path}`, {
    method,
    headers: { ...auth, ...(type ? { 'Content-Type': type } : {}) },
    body,
  });
  if (!resp.ok && !(method === 'GET' && resp.status === 404)) {
    throw new Error(`${method} ${path}: ${resp.status} ${await resp.text()}`);
  }
  return resp;
}

/** every file under the drafts folder, as paths relative to the site root */
async function listDrafts(folder = DRAFTS) {
  const entries = await (await api('GET', `source/${folder}`)).json();
  const files = await Promise.all(entries.map(async (entry) => (entry['content-type'] === 'application/folder'
    ? listDrafts(`${folder}${entry.name}`)
    : [{ path: `${folder}${entry.name}`, modified: entry['last-modified'] }])));
  return files.flat();
}

/** the draft's content as it goes live */
function toLive(content) {
  return content
    .replace(/<div>\s*<div>\s*(nav|footer)\s*<\/div>\s*<div>\s*\/drafts\/redesign\/fragments\/(nav|footer)\s*<\/div>\s*<\/div>\s*/gi, '')
    .replaceAll('/drafts/redesign/', '/');
}

const drafts = await listDrafts();
const plan = await Promise.all(drafts.map(async ({ path, modified }) => {
  const target = path.slice(DRAFTS.length);
  const draft = await (await api('GET', `source/${path}`)).text();
  const live = toLive(draft);
  const existing = await api('GET', `source/${target}`);
  const placeholders = [...new Set(live.match(PLACEHOLDER) ?? [])];
  const targetModified = existing.ok ? existing.headers.get('last-modified') : null;
  const stale = targetModified && new Date(targetModified) > new Date(modified);
  return {
    path,
    target,
    live,
    placeholders,
    isNew: !existing.ok,
    stale,
  };
}));

plan.sort((a, b) => a.target.localeCompare(b.target));
plan.forEach((item) => {
  const flagsText = [item.isNew ? 'new' : 'replaces', item.stale ? 'WARNING: real page changed after this draft' : ''].filter(Boolean).join(', ');
  console.log(`${item.path} → /${item.target}  (${flagsText})`);
  item.placeholders.forEach((p) => console.log(`    not written yet: ${p}`));
});

const unready = plan.filter((item) => item.placeholders.length);
if (mode === 'check') {
  console.log(`\n${plan.length} files; ${unready.length} still have placeholders.`);
  process.exit(0);
}
if (unready.length && !flags.includes('--allow-placeholders')) {
  console.error(`\n${unready.length} files still have placeholders: nothing ${mode === 'stage' ? 'staged' : 'published'}.`);
  process.exit(1);
}

const webPath = (target) => target.replace(/\.html$/, '').replace(/(^|\/)index$/, '$1');
for (const item of plan) {
  if (mode === 'stage') {
    const json = item.target.endsWith('.json');
    // POST, not PUT, so external images in a page are interned
    await api(json ? 'PUT' : 'POST', `source/${item.target}`, item.live, json ? 'application/json' : 'text/html');
    await api('POST', `preview/${webPath(item.target)}`);
    console.log(`staged and previewed /${webPath(item.target)}`);
  } else {
    await api('POST', `live/${webPath(item.target)}`);
    console.log(`published /${webPath(item.target)}`);
  }
}
