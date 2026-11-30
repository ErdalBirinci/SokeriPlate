import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? 'github' : 'list',
  // Test the built artifact, not the dev server: base path, service worker and
  // production assets are exactly what ships to Pages.
  use: {
    baseURL: 'http://127.0.0.1:5199/SokeriPlate/',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 5199',
    url: 'http://127.0.0.1:5199/SokeriPlate/',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  projects: [
    {
      name: 'app',
      // Reduced motion keeps the reveal animations out of the accessibility
      // scan: a colour mid-fade is not a colour anyone reads.
      use: { ...devices['Desktop Chrome'], reducedMotion: 'reduce' },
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
