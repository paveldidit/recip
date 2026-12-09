import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test('start page header: view, new recipe and import are direct buttons (no add sheet)', async ({ page }) => {
  await skipOnboarding(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  const header = page.locator('main header').first();
  const buttons = [header.getByRole('button', { name: /ansicht/i }), header.getByRole('button', { name: 'Neues Rezept' }), header.getByRole('button', { name: 'Rezept importieren' })];
  for (const b of buttons) {
    await expect(b).toBeVisible();
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  await expect(page.getByRole('button', { name: 'Rezept hinzufügen' })).toHaveCount(0);

  await buttons[1]!.click();
  await page.waitForURL(/#\/recipes\/new/);
  await page.goBack();
  await header.getByRole('button', { name: 'Rezept importieren' }).click();
  await page.waitForURL(/#\/import$/);
});
