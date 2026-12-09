import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

// The on-screen keyboard is emulated by shrinking the window while a text field has focus (what Android does).
test('bottom navigation hides while the keyboard is open and the form does not move', async ({ page }) => {
  await skipOnboarding(page);
  const full = page.viewportSize()!;
  await page.goto('./#/import/bulk');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await expect(nav).toBeVisible();

  const field = page.getByRole('textbox').first();
  await field.scrollIntoViewIfNeeded();
  const docTop = () => field.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
  const before = await docTop();
  await field.focus();
  await page.setViewportSize({ width: full.width, height: Math.round(full.height * 0.55) });
  await expect(nav).toBeHidden();
  // the field keeps its place in the page (no padding or layout change)
  expect(await docTop()).toBe(before);

  // moving focus to another field keeps the bar hidden
  await page.evaluate(() => {
    const extra = document.createElement('input');
    extra.id = 'extra-field';
    document.querySelector('main')!.prepend(extra);
  });
  await page.locator('#extra-field').focus();
  await page.waitForTimeout(400);
  await expect(nav).toBeHidden();
  await page.locator('#extra-field').evaluate((el) => el.remove());
  await field.focus();

  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.setViewportSize(full);
  await expect(nav).toBeVisible();
  expect(await docTop()).toBe(before);
});

test('focus without a smaller window (hardware keyboard) keeps the bar', async ({ page }) => {
  await skipOnboarding(page);
  await page.goto('./#/import/bulk');
  await page.getByRole('textbox').first().focus();
  await page.waitForTimeout(400);
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
});
