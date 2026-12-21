import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '.skills/**', // vendored agent skills (node:test suites)
      '.claude/**',
      'worker/**', // Cloudflare worker has its own package
      'test/e2e/**', // Playwright behavior tests: npm run test:e2e
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: [
        'node_modules/',
        'test/',
        '**/*.config.js',
      ],
    },
  },
});
