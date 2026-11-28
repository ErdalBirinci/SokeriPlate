import { expect, test } from '@playwright/test';

/**
 * The landing page has no other safety net: these are the invariants that broke
 * in review (a split highlight, unreadable axis labels, a marquee label cutting
 * a chip) plus horizontal overflow, checked at the three reference widths.
 */
test.describe('landing layout', () => {
  test('renders the hero without horizontal overflow', async ({ page }) => {
    await page.goto('/SokeriPlate/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Remember the');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test('keeps the highlighted phrase on one line', async ({ page }) => {
    await page.goto('/SokeriPlate/');
    const boxes = await page.locator('.hero-title em').evaluate((node) => node.getClientRects().length);
    expect(boxes).toBe(1);
  });

  test('keeps the glucose curve labels legible', async ({ page }) => {
    await page.goto('/SokeriPlate/');
    // Only the main sample chart counts: the tiny curve inside the app mock is
    // deliberately decorative, while this one carries the axis values.
    const smallest = await page.evaluate(() => {
      const panel = document.querySelector('.curve-panel');
      const curve = panel?.querySelector('.glucose-curve');
      if (!panel || !curve) return 0;
      const scale = curve.getBoundingClientRect().width / 500;
      const sizes = Array.from(panel.querySelectorAll('.curve-ylabel, .curve-xlabel')).map(
        (node) => Number.parseFloat(getComputedStyle(node).fontSize) * scale,
      );
      return sizes.length ? Math.min(...sizes) : 0;
    });
    expect(smallest).toBeGreaterThan(7.5);
  });

  test('fades the meal marquee under its label', async ({ page }) => {
    await page.goto('/SokeriPlate/');
    const faded = await page
      .locator('.marquee-label')
      .evaluate((node) => getComputedStyle(node).backgroundImage.includes('linear-gradient'));
    expect(faded).toBe(true);
  });

  test('the sample-week link opens the journal with demo data', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'landing-1440', 'covered once on the widest layout');
    await page.goto('/SokeriPlate/');
    await page.getByRole('button', { name: /explore a sample week/i }).click();
    await expect(page.getByRole('navigation', { name: 'App menu' })).toBeVisible();
    await expect(page.getByText('Margherita Pizza').first()).toBeVisible();
  });
});
