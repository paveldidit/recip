import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('colour scheme and light/dark are chosen per device and kept after a reload', async ({ page }) => {
  await page.goto('./#/settings/display');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-color-theme', 'forest');

  await page.getByRole('radio', { name: 'Himbeere' }).click();
  await expect(html).toHaveAttribute('data-color-theme', 'raspberry');
  await expect(page.getByRole('radio', { name: 'Himbeere' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // the dark variant of the chosen scheme is applied (background token + status bar)
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--recip-bg').trim());
  expect(bg).toBe('#22161D');
  await page.reload();
  await expect(html).toHaveAttribute('data-color-theme', 'raspberry');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#22161D');
});
