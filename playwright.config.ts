import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  // Live YouTube is slow to settle and every test shares one browser profile.
  timeout: 90_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    locale: 'en-US',
    viewport: { width: 1400, height: 900 },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
});
