import { defineConfig, devices } from '@playwright/test';

// Run after building both ../client and this app; never deploys either build.
export default defineConfig({
  testDir: './tests',
  testMatch: 'differential.spec.ts',
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    trace: 'on',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  webServer: [
    { command: 'node tests/serve-static.mjs', url: 'http://127.0.0.1:4178', reuseExistingServer: false },
    { command: 'PHASE_TEST_ROOT=../client/dist PHASE_TEST_PORT=4179 PHASE_TEST_FALLBACK=index.html node tests/serve-static.mjs', url: 'http://127.0.0.1:4179', reuseExistingServer: false },
  ],
});
