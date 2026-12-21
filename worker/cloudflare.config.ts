import { bindings, defineConfig, triggers } from 'cf/config';

/**
 * CDN worker for www.shsteimer.com: proxies requests to the AEM Edge Delivery origin
 * (BYO CDN with push invalidation). Deployed by .github/workflows/worker.yaml on merge to main.
 */
export default defineConfig({
  accountId: 'bf19ac6f539e93e558258eaf076d3fd7',
  worker: {
    name: 'helix-worker',
    compatibilityDate: '2025-10-08',
    entrypoint: 'src/index.js',
    observability: {
      enabled: false,
    },
    triggers: [
      triggers.fetch({
        pattern: 'www.shsteimer.com/*',
        // zone accepts a zone name or ID; this is the ID of the shsteimer.com zone
        zone: '6ef86e33d87f653ea1c2c56c11ea186f',
      }),
    ],
    env: {
      // must match main--{site}--{org}.aem.live; the worker refuses other origins
      ORIGIN_HOSTNAME: bindings.text('main--shsteimer-com-sb--shsteimer.aem.live'),
      // Optional, see src/index.js:
      // PUSH_INVALIDATION: bindings.text('disabled'), // not recommended in production
      // SHARE_CARDS: bindings.text('disabled'), // pages keep the default og:image (see README)
      // ORIGIN_AUTHENTICATION: only if site authentication is enabled; set it as a secret
    },
  },
});
