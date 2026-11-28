import { expect, test, type Page } from '@playwright/test';

async function seedSample(page: Page) {
  await page.goto('/SokeriPlate/app/');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Start my log' }).click();
  await expect(page.getByRole('navigation', { name: 'App menu' })).toBeVisible();
  const closeGuide = page.getByRole('button', { name: /Got it/ });
  await closeGuide.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined);
  if (await closeGuide.isVisible()) await closeGuide.click();
}

async function openSettings(page: Page) {
  await page.getByRole('navigation', { name: 'App menu' }).getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
}

async function logCount(page: Page): Promise<string> {
  return (await page.locator('.data-row').filter({ hasText: 'Meal logs' }).locator('b').textContent()) ?? '';
}

test('the lock can be reset without losing journal records', async ({ page }) => {
  await seedSample(page);
  await openSettings(page);
  const recordsBefore = await logCount(page);

  await page.locator('#app-lock-pass').fill('forgetme');
  await page.locator('#app-lock-confirm').fill('forgetme');
  await page.getByRole('button', { name: 'Enable app lock' }).click();
  await expect(page.getByRole('checkbox', { name: /Auto-lock this screen/ })).toBeChecked();
  await page.getByRole('button', { name: 'Lock now' }).click();

  await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
  await expect(page.getByText('Screen lock only — not encryption.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Forgot passcode? Reset app lock' })).toBeVisible();

  await page.getByRole('button', { name: 'Forgot passcode? Reset app lock' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reset the app lock?' });
  await expect(dialog).toContainText('This is not encryption.');
  await dialog.getByRole('button', { name: 'Keep lock' }).click();
  await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();

  await page.getByRole('button', { name: 'Forgot passcode? Reset app lock' }).click();
  await page
    .getByRole('dialog', { name: 'Reset the app lock?' })
    .getByRole('button', { name: 'Reset app lock', exact: true })
    .click();

  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  expect(await logCount(page)).toBe(recordsBefore);
  expect(await page.evaluate(() => localStorage.getItem('sokeriplate-app-lock'))).toBeNull();
});

test('context filters and one-tap labels work in History', async ({ page }) => {
  await seedSample(page);
  await page.getByRole('navigation', { name: 'App menu' }).getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'History', exact: true })).toBeVisible();

  await page.getByLabel('Filter by context').selectOption('out');
  await expect(page.getByText('No logs match')).toBeVisible();
  await page.getByLabel('Filter by context').selectOption('all');
  await expect(page.getByText('No logs match')).toBeHidden();

  const quickLabel = page.getByRole('button', { name: 'Set 4h label to In range' }).first();
  await expect(quickLabel).toBeVisible();
  await quickLabel.click();
  await expect(page.getByText('4h label saved as In range.')).toBeVisible();
});

test('auto-lock covers the journal when the tab is hidden', async ({ page }) => {
  await seedSample(page);
  await openSettings(page);

  await page.locator('#app-lock-pass').fill('autolock');
  await page.locator('#app-lock-confirm').fill('autolock');
  await page.getByRole('button', { name: 'Enable app lock' }).click();
  await expect(page.getByRole('checkbox', { name: /Auto-lock this screen/ })).toBeChecked();

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('heading', { name: 'Your journal is locked' })).toBeVisible();
  await expect(page.getByText('Screen lock only — not encryption.')).toBeVisible();
});

test('deleting all records can be undone from the recovery snapshot', async ({ page }) => {
  await seedSample(page);
  await openSettings(page);
  const recordsBefore = await logCount(page);

  await page.getByRole('button', { name: 'Delete all records' }).click();
  await page.getByRole('dialog', { name: 'Delete all records?' }).getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByText('All records deleted.')).toBeVisible();
  expect(await logCount(page)).toBe('0');

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText('Previous data restored.')).toBeVisible();
  expect(await logCount(page)).toBe(recordsBefore);
});

test('the log sheet can reuse last time’s values', async ({ page }) => {
  await seedSample(page);
  await page.locator('.quick-chip').filter({ hasText: 'Margherita Pizza' }).click();

  const sheet = page.getByRole('dialog', { name: 'Log a meal' });
  await expect(sheet.getByText(/Last time:/)).toBeVisible();
  await expect(sheet.getByRole('button', { name: '2-hour: Green (In range)' })).toBeVisible();

  await sheet.getByRole('button', { name: 'Use last values' }).click();
  await expect(sheet.locator('#entry-bolus')).toHaveValue(/^\d+(\.\d+)?$/);
});

test('hide-values mode is a visible, reversible display preference', async ({ page }) => {
  await seedSample(page);

  await page.getByRole('button', { name: 'Hide labels' }).click();
  await expect(page.locator('.app')).toHaveClass(/hide-values/);
  await expect(page.getByRole('button', { name: 'Labels hidden' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Labels hidden' }).click();
  await expect(page.locator('.app')).not.toHaveClass(/hide-values/);
});
