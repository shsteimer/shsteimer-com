# AGENTS.md

Edge Delivery Services. Read a block first. Omissions are in the repo or known.

## Avoid
- `scripts/aem.js` is vendored. Never edit.
- Markup comes from the backend. `curl localhost:3000/x.plain.html` first.
- `buildAutoBlocks` rewrites content before your block runs.
- Authors omit and add cells. Decorate defensively.
- No build step; devDependencies only.
- Scope CSS to `.blockname`; `-wrapper`/`-container` are section classes.
- `fragment/fragment.js` is the only cross-block import. Otherwise use `/scripts/`.

## Outdated
- `fstab.yaml`, `helix-query.yaml`, `paths.json` are retired. Config lives at tools.aem.live.

## Remember
- Content lives in Source Bus on site `shsteimer-com-sb` (api.aem.live), not Google Drive. The `shsteimer-com` site is stale.
- `aem up`: local code, previewed content. It needs `AEM_PAGES_URL=https://main--shsteimer-com-sb--shsteimer.aem.page` in `.env` (or `--url` with that URL, e.g. in a worktree without `.env`); otherwise it takes the site from the git remote and serves the stale `shsteimer-com` content.
- Merging `main` ships code; content publishes separately.
- Redesign content waits in Source Bus under `/drafts/redesign/` (real paths mirrored). `node tools/launch.mjs check|stage|publish` moves it live.
- Design rules: the style guide, Source Bus `/drafts/style-guide` (https://main--shsteimer-com-sb--shsteimer.aem.page/drafts/style-guide). Preview it, never publish it.
- Never write site text (copy, labels, alt text, tags): Sean writes every word. Use placeholders like `[label: link to all posts]`.
- Tests: `npm test` (Vitest unit), `npm run test:e2e` (Playwright, role-based behavior tests in `test/e2e`; `BASE_URL` defaults to `aem up`, CI uses the branch preview). Previews rate-limit (429): keep E2E requests low. Check widths 375/768/1080/1400 (breakpoints 600/900/1200). Needs Node 24.
- A PR without a `{branch}--shsteimer-com-sb--shsteimer.aem.page/{path}` link is rejected.
- All committed files are served. Use `.hlxignore`.
- Skills: `/plugin marketplace add adobe/skills`, then `aem-edge-delivery-services` (23 skills). For docs, search `site:www.aem.live <terms>`.
