import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * Accessibility is the one regression the other tests cannot see: Playwright
 * clicks and reads a page even when a label is missing, a contrast pair is
 * unreadable or a landmark is absent. These run over the built artifact, like
 * the rest of the suite, so the colours and markup checked are the ones Pages
 * serves.
 */

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function expectNoViolations(page: import('@playwright/test').Page, path: string) {
  await page.goto(path);
  // Reveal animations fade text in; scan the settled page so the contrast
  // measured is the one a reader sees, not a frame mid-transition.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const summary = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help} — ${violation.nodes
        .map((node) => node.target.join(' '))
        .join(', ')}`,
  );
  expect(summary, `axe violations on ${path}`).toEqual([]);
}

test('the landing page has no WCAG A/AA violations', async ({ page }) => {
  await expectNoViolations(page, '/SokeriPlate/');
});

test('the first-run journal screen has no WCAG A/AA violations', async ({ page }) => {
  await expectNoViolations(page, '/SokeriPlate/app/');
});
