import { expect, test, type Page } from '@playwright/test';

/**
 * What the service worker keeps is what a returning visitor gets offline. This is
 * a single-page app, so the rules that matter are narrower than in a multi-page
 * site and all of them are invisible to the unit tests:
 *
 *  - the cached shell stays the app: a cache-busting query string must not add a
 *    second copy of it, and a failed navigation must not replace it;
 *  - the app still opens with no network at all, which is the whole promise of
 *    the offline cache.
 */

const CACHE_PREFIX = 'sokeriplate-shell-';
const BASE_PATH = '/SokeriPlate/';
const SHELL_KEY = `${BASE_PATH}index.html`;

/** This app's shell cache entries, as { path, search }. */
function readCache(page: Page) {
  return page.evaluate(async (prefix) => {
    const entries: { path: string; search: string }[] = [];
    for (const key of (await caches.keys()).filter((name) => name.startsWith(prefix))) {
      const cache = await caches.open(key);
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        entries.push({ path: url.pathname, search: url.search });
      }
    }
    return entries;
  }, CACHE_PREFIX);
}

/** The cached body of one path, or null. */
function cachedText(page: Page, path: string) {
  return page.evaluate(async (target) => {
    const response = await caches.match(new URL(target, location.origin).href);
    return response ? response.text() : null;
  }, path);
}

/** Opens the app and waits until the worker controls the page. */
async function activateWorker(page: Page, path = `${BASE_PATH}app/`) {
  await page.goto(path);
  await page.evaluate(async (swPath) => {
    await navigator.serviceWorker.register(swPath);
    await navigator.serviceWorker.ready;
  }, `${BASE_PATH}sw.js`);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test('the app still opens when the network is gone', async ({ page, context }) => {
  await activateWorker(page);
  await expect(page.getByRole('checkbox').first()).toBeVisible();

  // the shell is written on navigation and the hashed assets at install
  await expect
    .poll(async () => (await readCache(page)).some((entry) => entry.path === SHELL_KEY))
    .toBe(true);
  const shell = await cachedText(page, SHELL_KEY);
  expect(shell).toContain('id="root"');

  await context.setOffline(true);
  try {
    const response = await page.reload();
    expect(response?.status()).toBe(200);
    await expect(page.locator('#root')).not.toBeEmpty();
    await expect(page).toHaveTitle(/SokeriPlate/);
  } finally {
    await context.setOffline(false);
  }
});

test('a cache-busting query string does not duplicate the shell', async ({ page }) => {
  await activateWorker(page);

  await page.goto(`${BASE_PATH}app/?v=one`);
  await page.goto(`${BASE_PATH}app/?v=two`);

  const cached = await readCache(page);
  expect(cached.filter((entry) => entry.path === SHELL_KEY).length).toBe(1);
  expect(cached.filter((entry) => entry.search !== '')).toEqual([]);
});

test('with no network, a deep link still opens the app from the cache', async ({ page, context }) => {
  await activateWorker(page);
  await expect
    .poll(async () => (await readCache(page)).some((entry) => entry.path === SHELL_KEY))
    .toBe(true);

  await context.setOffline(true);
  try {
    const response = await page.goto(`${BASE_PATH}app/?from=offline`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('#root')).not.toBeEmpty();
    await expect(page).toHaveTitle(/SokeriPlate/);
  } finally {
    await context.setOffline(false);
  }
});
