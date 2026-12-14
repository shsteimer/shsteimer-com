// eslint-disable-next-line import/no-unresolved
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/plugins/experimentation/tests/**', // Playwright tests, not Vitest
      '.skills/**', // vendored agent skills (node:test suites)
      '.claude/**',
      'worker/**', // Cloudflare worker has its own package
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: [
        'node_modules/',
        'test/',
        '**/*.config.js',
        'plugins/experimentation/tests/**',
      ],
    },
  },
});
