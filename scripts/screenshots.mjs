#!/usr/bin/env node
/**
 * Regenerates every screenshot the README uses, from the current UI.
 *
 *   npm run screenshots
 *
 * Starts its own Vite server on 127.0.0.1:5198, opens fresh Chromium contexts
 * (no profile, so no real journal data), loads the built-in sample week and
 * writes the seven files into docs/screenshots/.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const PORT = 5198;
const BASE = `http://127.0.0.1:${PORT}/`;
const OUT = path.resolve('docs/screenshots');

/**
 * Headless Chromium reports notifications as "denied" even when the context
 * grants them (Chromium issue 40674256), which would add a misleading warning
 * to the reminder card. Present the state a real browser shows after the prompt.
 */
function grantedNotificationPermission() {
  if (typeof Notification !== 'undefined') {
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
  }
}

async function shoot(page, file, options = {}) {
  const { waitMs = 350, ...screenshot } = options;
  await page.evaluate(() => document.fonts.ready.then(() => undefined, () => undefined));
  if (waitMs) await page.waitForTimeout(waitMs);
  await page.screenshot({ path: path.join(OUT, file), animations: 'disabled', ...screenshot });
  console.log(`  docs/screenshots/${file}`);
}

/** A fresh, isolated page that reports uncaught app errors instead of hiding them. */
async function newPage(browser, contextOptions) {
  const context = await browser.newContext(contextOptions);
  await context.addInitScript(grantedNotificationPermission);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return { context, page, errors };
}

async function openDemoJournal(page, navName) {
  await page.goto(`${BASE}app/?demo=1`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: navName }).waitFor({ state: 'visible', timeout: 20_000 });
  const gotIt = page.getByRole('button', { name: /Got it/ });
  await gotIt
    .waitFor({ state: 'visible', timeout: 2_500 })
    .then(() => gotIt.click())
    .catch(() => undefined);
}

function failOnPageErrors(label, errors) {
  if (errors.length) throw new Error(`${label} threw while capturing: ${errors.join('; ')}`);
}

async function main() {
  await mkdir(OUT, { recursive: true });

  let server;
  let browser;
  try {
    server = await createServer({
      server: { host: '127.0.0.1', port: PORT, strictPort: true },
      logLevel: 'error',
    });
    try {
      await server.listen();
    } catch (cause) {
      throw new Error(`Vite could not listen on ${BASE}; is port ${PORT} already in use?`, { cause });
    }

    try {
      browser = await chromium.launch();
    } catch (cause) {
      throw new Error('Chromium could not start. Run "npx playwright install chromium" once.', { cause });
    }

    console.log(`Capturing from ${BASE}`);

    const desktop = await newPage(browser, { viewport: { width: 1440, height: 900 } });
    await desktop.page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await desktop.page.getByRole('heading', { level: 1 }).first().waitFor();
    await shoot(desktop.page, 'landing.jpg', { waitMs: 900, type: 'jpeg', quality: 88 });

    await openDemoJournal(desktop.page, 'App menu');
    await shoot(desktop.page, 'journal.png', { waitMs: 600 });

    const nav = desktop.page.getByRole('navigation', { name: 'App menu' });
    for (const view of ['Analytics', 'History', 'Settings']) {
      await nav.getByRole('link', { name: view }).click();
      await desktop.page.getByRole('heading', { name: view, level: 1 }).waitFor();
      if (view === 'Analytics') {
        // Fit the page title and the pre-bolus comparison into one frame by
        // growing this shot instead of cropping the top of the page.
        const preBolus = desktop.page.locator('.strategy-panel').filter({ hasText: 'Pre-bolus timing' });
        await preBolus.waitFor({ state: 'visible' });
        const height = await preBolus.evaluate((element) =>
          Math.ceil(element.getBoundingClientRect().bottom + window.scrollY + 24),
        );
        await desktop.page.setViewportSize({ width: 1440, height: Math.min(2200, height) });
        await desktop.page.evaluate(() => window.scrollTo(0, 0));
      }
      await shoot(desktop.page, `${view.toLowerCase()}.png`, { waitMs: 400 });
      if (view === 'Analytics') await desktop.page.setViewportSize({ width: 1440, height: 900 });
    }

    const reminderCard = desktop.page.locator('.settings-card').filter({ hasText: 'Check-in reminders' });
    await reminderCard.scrollIntoViewIfNeeded();
    await reminderCard.screenshot({
      path: path.join(OUT, 'settings-reminders.png'),
      animations: 'disabled',
    });
    console.log('  docs/screenshots/settings-reminders.png');

    failOnPageErrors('The desktop journal', desktop.errors);
    await desktop.context.close();

    const mobile = await newPage(browser, {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await openDemoJournal(mobile.page, 'Mobile menu');
    await shoot(mobile.page, 'journal-mobile.png', { waitMs: 600 });
    failOnPageErrors('The mobile journal', mobile.errors);
    await mobile.context.close();
  } finally {
    await browser?.close().catch(() => undefined);
    await server?.close().catch(() => undefined);
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Screenshot capture failed: ${message}`);
  process.exitCode = 1;
});
