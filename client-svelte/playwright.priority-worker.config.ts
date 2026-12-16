import { defineConfig, devices } from '@playwright/test';

// Exercise the existing UI and actual engine Worker against the development host.
process.env.PHASE_PRIORITY_DIAGNOSTICS = '1';
export default defineConfig({
  testDir: './tests',
  testMatch: ['priority-flow.spec.ts', 'priority-worker-queue.spec.ts'],
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4181',
    ...devices['Desktop Chrome'],
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
  },
  webServer: {
    command: './node_modules/.bin/vite dev --host 127.0.0.1 --port 4181',
    url: 'http://127.0.0.1:4181',
    reuseExistingServer: false,
    timeout: 120_000
  }
});
