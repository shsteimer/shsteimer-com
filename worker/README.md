# www.shsteimer.com CDN worker

Cloudflare Worker on `www.shsteimer.com/*` that proxies to the AEM Edge Delivery origin
(`ORIGIN_HOSTNAME`, currently `main--shsteimer-com-sb--shsteimer.aem.live`, the Source Bus site) as a BYO CDN with push
invalidation. It is based on Adobe's [recommended production worker](https://github.com/adobe/aem-cloudflare-prod-worker):
it redirects non-default ports, hides `/drafts/`, allow-lists query parameters (media: `format`,
`height`, `optimize`, `width`; JSON: `limit`, `offset`, `sheet`; everything else: none), limits
`/.rum/` and `/.optel/` to GET/POST/OPTIONS, and drops the CSP header on 304s. Site additions:
a `/cache-test.json` edge-cache check, logging of error responses, the feeds, and share cards.

## Feeds

`/feed.xml` (RSS 2.0) and `/feed.json` (JSON Feed 1.1) are built on each request from
`/query-index.json` (`src/feeds.js`): dated posts (`template: post`), newest first, each with its
description as the summary and its tags. The feed's title and description come from the home
page's index row (`/`, else `/blog/`).

What's cached is the input, not the feed: the index is fetched through the zone with
`cacheEverything`, like any page, and AEM's push invalidation purges it on publish, so a new
post appears on the next feed request. No TTL, no Workers Cache. Responses carry a weak ETag
from the index's newest `lastModified` and row count, so feed readers get 304s.

Built and deployed with the [Cloudflare CLI](https://developers.cloudflare.com/cf/) (`cf`);
configuration lives in `cloudflare.config.ts`. `cf` needs Node.js ^22.23, ^24.22 or ^26.12.

```sh
cd worker
npm ci
npm run dev      # cf dev: local server on http://localhost:8787
npm test         # vitest: request handling with a mocked origin
npm run build    # cf build: writes .cloudflare/output
npx cf deploy --prebuilt --dry-run
```

Local requests carry a port, so the worker answers them with its port redirect; only
`/cache-test.json` is useful locally.

## Share cards

`/og/{page}.png` is a page's Open Graph image (`src/share-card.js`): 1200 × 630, the page's
title in IBM Plex Sans 600 with the byline below (style guide: Share cards). `/og/index.png` is
the home page's card. On HTML responses the worker points `og:image`, `og:image:secure_url` and
`twitter:image` at the card, but only where they are the site default
(`/default-meta-image…`): a page with its own image keeps it. The card URL carries a hash of
the title (`?v=`), so a changed title is a new URL for social networks too.

Rendering uses satori (layout, `satori/layout.wasm`) and resvg (`@resvg/resvg-wasm`), imported
as compiled wasm modules in `src/share-card-assets.js`, since Workers can't compile wasm from
bytes at run time. Fonts are Fontsource's Latin WOFF files of IBM Plex Sans 400 and 600 (SIL
Open Font License), copied to `src/fonts/*.bin` so they import as binary data.

A card costs about 15 ms of CPU warm, more on a cold start, so each one is rendered once per
title and data center and kept in the Cache API under the title-hash key. Nothing ever needs
purging: a new title is a new key. The Workers Free plan allows 10 ms of CPU a request; on it,
card requests can fail. `SHARE_CARDS: 'disabled'` turns cards off and leaves the default
image in place.

Testing in `cf dev` needs two temporary local changes: requests are `http` and the bindings in
`cloudflare.config.ts` aren't applied, so the origin check fails. Unit tests render real cards
in Node (`test/helpers/node-renderer.js`).

## Deploys

`.github/workflows/worker.yaml` runs on any change under `worker/`:

- pull requests: `npm test`, `cf build` + `cf deploy --prebuilt --dry-run`
- push to `main`: the same, then `cf deploy --prebuilt` to production

The deploy needs a `CLOUDFLARE_API_TOKEN` repository secret: an account API token limited
to this account, with **Workers Scripts: Edit** and, for the `shsteimer.com` zone,
**Workers Routes: Edit**.

## Configuration

In `cloudflare.config.ts` under `env`:

- `ORIGIN_HOSTNAME` (required): must match `main--{site}--{org}.aem.live`. The site's `cdn.prod`
  config (push invalidation) must be on the same site. To roll back to the Google Drive site,
  set it to `main--shsteimer-com--shsteimer.aem.live` and move `cdn.prod` back.
- `PUSH_INVALIDATION`: set to `disabled` to opt out (not recommended in production).
- `ORIGIN_AUTHENTICATION`: only if AEM site authentication is enabled; store it as a secret.

Workers Cache is intentionally not enabled: AEM push invalidation purges the zone cache, which
cannot clear Workers Cache entries, so published changes would be served stale.
