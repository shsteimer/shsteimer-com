# www.shsteimer.com CDN worker

Cloudflare Worker on `www.shsteimer.com/*` that proxies to the AEM Edge Delivery origin
(`main--shsteimer-com--shsteimer.aem.live`) as a BYO CDN with push invalidation. It also
redirects non-default ports, hides `/drafts/`, strips query strings from extensionless URLs,
and serves a `/cache-test.json` edge-cache check.

Built and deployed with the [Cloudflare CLI](https://developers.cloudflare.com/cf/) (`cf`);
configuration lives in `cloudflare.config.ts`. `cf` needs Node.js ^22.23, ^24.22 or ^26.12.

```sh
cd worker
npm ci
npm run dev      # cf dev: local server on http://localhost:8787
npm run build    # cf build: writes .cloudflare/output
npx cf deploy --prebuilt --dry-run
```

Local requests carry a port, so the worker answers them with its port redirect; only
`/cache-test.json` is useful locally.

## Deploys

`.github/workflows/worker.yaml` runs on any change under `worker/`:

- pull requests: `cf build` + `cf deploy --prebuilt --dry-run`
- push to `main`: the same, then `cf deploy --prebuilt` to production

The deploy needs a `CLOUDFLARE_API_TOKEN` repository secret: an account API token limited
to this account, with **Workers Scripts: Edit** and, for the `shsteimer.com` zone,
**Workers Routes: Edit**.

## Changing the origin

Update `ORIGIN_HOST` in `cloudflare.config.ts`, e.g. `--www-shsteimer-com--shsteimer.aem.live`
for the Source Bus site, and merge to `main`.
