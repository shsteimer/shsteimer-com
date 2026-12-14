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
      // origin is `${ORIGIN_BRANCH}${ORIGIN_HOST}`, i.e. main--shsteimer-com--shsteimer.aem.live
      ORIGIN_BRANCH: bindings.text('main'),
      ORIGIN_HOST: bindings.text('--shsteimer-com--shsteimer.aem.live'),
    },
  },
});
