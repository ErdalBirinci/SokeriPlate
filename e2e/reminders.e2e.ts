import { expect, test, type Page } from '@playwright/test';

// Headless Chromium grants the permission but still reports
// Notification.permission as "denied" (crbug 40674256), so the probe below also
// presents the granted state the app would get from a real browser prompt.
test.use({ permissions: ['notifications'] });

type SentNotification = { title: string; body: string; via: string };

/**
 * Records the notification calls the app makes, then hands them to the real
 * browser API. This proves the dispatch happened, not just that a setting
 * changed.
 */
async function installNotificationProbe(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __sokeriplateNotifications?: Array<{ title: string; body: string; via: string }>;
      Notification: typeof Notification;
      ServiceWorkerRegistration?: typeof ServiceWorkerRegistration;
    };
    const calls: Array<{ title: string; body: string; via: string }> = [];
    w.__sokeriplateNotifications = calls;
    const record = (title: string, options: NotificationOptions | undefined, via: string) => {
      calls.push({ title, body: options?.body ?? '', via });
    };

    const Native = w.Notification;
    if (Native) {
      const Spied = function (this: unknown, title: string, options?: NotificationOptions) {
        record(title, options, 'page');
        try {
          return new Native(title, options);
        } catch {
          return {};
        }
      };
      Object.assign(Spied, {
        permission: 'granted',
        requestPermission: async () => 'granted',
      });
      w.Notification = Spied as unknown as typeof Notification;
    }

    const proto = w.ServiceWorkerRegistration?.prototype as
      | { showNotification?: (title: string, options?: NotificationOptions) => Promise<void> }
      | undefined;
    if (proto && typeof proto.showNotification === 'function') {
      const original = proto.showNotification;
      proto.showNotification = function (title: string, options?: NotificationOptions) {
        record(title, options, 'service-worker');
        return original.call(proto, title, options);
      };
    }
  });
}

async function startWithSample(page: Page) {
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

async function sentNotifications(page: Page): Promise<SentNotification[]> {
  return page.evaluate(
    () =>
      (window as unknown as { __sokeriplateNotifications?: Array<{ title: string; body: string; via: string }> })
        .__sokeriplateNotifications ?? [],
  );
}

test.beforeEach(async ({ page }) => {
  await installNotificationProbe(page);
});

test('a due check-in fires a real browser notification once reminders are on', async ({ page }) => {
  await startWithSample(page);
  expect(await page.evaluate(() => Notification.permission)).toBe('granted');

  await openSettings(page);
  const toggle = page.getByRole('checkbox', { name: /Notify me when a check-in is due/ });
  await expect(toggle).not.toBeChecked();
  // The checkbox reflects a saved setting, so it changes after IndexedDB writes.
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.getByText('Check-in reminders are on for this browser.')).toBeVisible();

  await expect.poll(async () => (await sentNotifications(page)).length, { timeout: 10_000 }).toBeGreaterThan(0);

  const sent = await sentNotifications(page);
  // The sample week has a pizza log 5.4 hours old whose 4-hour label is still
  // missing, so it must be the one announced.
  const checkIn = sent.find((item) => item.title.includes('Margherita Pizza'));
  expect(checkIn, `sent: ${JSON.stringify(sent)}`).toBeTruthy();
  expect(checkIn?.title).toContain('4-hour check-in');
  expect(checkIn?.body).toContain('4-hour mark');
  // The production build registers a service worker, so the dispatch can go
  // through either the registration or the page constructor.
  expect(['page', 'service-worker']).toContain(checkIn?.via);
});

test('the reminder choice is saved from the log sheet and survives a reload', async ({ page }) => {
  await startWithSample(page);

  await page.locator('.app-topbar').getByRole('button', { name: 'Log a meal', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Log a meal' });
  const choice = sheet.getByRole('checkbox', { name: /Remind me at the 2- and 4-hour marks/ });
  await expect(choice).not.toBeChecked();
  await choice.click();
  await expect(choice).toBeChecked();

  await sheet.locator('#entry-bolus').fill('4');
  await sheet.getByRole('button', { name: 'Save meal' }).click();
  await expect(page.getByText('Meal log added.')).toBeVisible();
  // The reminder is no longer an extra on a disappearing toast.
  await expect(page.getByRole('button', { name: 'Add 2/4h reminder' })).toHaveCount(0);

  await openSettings(page);
  await expect(page.getByRole('checkbox', { name: /Notify me when a check-in is due/ })).toBeChecked();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Notify me when a check-in is due/ })).toBeChecked();
});
