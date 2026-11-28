import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5199',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 5199',
    url: 'http://127.0.0.1:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'app',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /landing\.e2e\.ts/,
    },
    // The landing page broke twice at widths nobody tested; pin the three
    // reference widths the design is reviewed at.
    {
      name: 'landing-390',
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } },
      testMatch: /landing\.e2e\.ts/,
    },
    {
      name: 'landing-1024',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 900 } },
      testMatch: /landing\.e2e\.ts/,
    },
    {
      name: 'landing-1440',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testMatch: /landing\.e2e\.ts/,
    },
  ],
});
