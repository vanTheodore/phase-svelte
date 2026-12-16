import { defineConfig, devices } from '@playwright/test';
// Separate hosts for the two real production builds; never deploys either.
export default defineConfig({
  testDir: './tests', testMatch: 'discard-differential.spec.ts', workers: 1,
  use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } },
  webServer: [
    { command: 'PHASE_TEST_PORT=4180 node tests/serve-static.mjs', url: 'http://127.0.0.1:4180', reuseExistingServer: false },
    { command: 'PHASE_TEST_ROOT=../client/dist PHASE_TEST_PORT=4181 PHASE_TEST_FALLBACK=index.html node tests/serve-static.mjs', url: 'http://127.0.0.1:4181', reuseExistingServer: false },
  ],
});
