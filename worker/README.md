# www.shsteimer.com CDN worker

Cloudflare Worker on `www.shsteimer.com/*` that proxies to the AEM Edge Delivery origin
(`ORIGIN_HOSTNAME`, currently `main--shsteimer-com-sb--shsteimer.aem.live`, the Source Bus site) as a BYO CDN with push
invalidation. It is based on Adobe's [recommended production worker](https://github.com/adobe/aem-cloudflare-prod-worker):
it redirects non-default ports, hides `/drafts/`, allow-lists query parameters (media: `format`,
`height`, `optimize`, `width`; JSON: `limit`, `offset`, `sheet`; everything else: none), limits
`/.rum/` and `/.optel/` to GET/POST/OPTIONS, and drops the CSP header on 304s. Site additions:
a `/cache-test.json` edge-cache check and logging of error responses.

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
