import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  // Dev and differential tests require different servers; use their configs.
  testIgnore: ['dev-wasm.spec.ts', 'differential.spec.ts', 'discard-differential.spec.ts'],
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4178',
    ...devices['Desktop Chrome'],
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
  },
  webServer: {
    command: 'node tests/serve-static.mjs',
    url: 'http://127.0.0.1:4178',
    reuseExistingServer: false
  }
});
