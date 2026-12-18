import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PHASE_TEST_PORT ?? 4178);
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests',
  // Dev and differential tests require different servers; use their configs.
  testIgnore: ['dev-wasm.spec.ts', 'priority-worker-queue.spec.ts', 'differential.spec.ts', 'discard-differential.spec.ts', 'opt-differential.spec.ts', 'stack-differential.spec.ts', 'motion-differential.spec.ts', 'export-differential.spec.ts', 'copy-differential.spec.ts'],
  workers: 1,
  use: {
    baseURL: url,
    ...devices['Desktop Chrome'],
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
  },
  webServer: {
    command: 'node tests/serve-static.mjs',
    url,
    reuseExistingServer: false
  }
});
