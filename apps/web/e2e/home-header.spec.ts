import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test('start page header: view, create and import are direct buttons (no add sheet, no tiles)', async ({ page }) => {
  await skipOnboarding(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  const header = page.locator('main header').first();
  const buttons = [header.getByRole('button', { name: /ansicht/i }), header.getByRole('button', { name: 'Rezept erstellen' }), header.getByRole('button', { name: 'Rezept importieren' })];
  for (const b of buttons) {
    await expect(b).toBeVisible();
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  await expect(page.getByRole('button', { name: 'Rezept hinzufügen' })).toHaveCount(0);
  // create and import look the same; the big tiles for Zufall and Reste are gone (both are in the bottom nav)
  expect(await buttons[1]!.getAttribute('class')).toBe(await buttons[2]!.getAttribute('class'));
  await expect(page.getByRole('link', { name: /Überrasch mich|Was muss weg/ })).toHaveCount(0);

  await buttons[1]!.click();
  await page.waitForURL(/#\/recipes\/new/);
  await page.goBack();
  await header.getByRole('button', { name: 'Rezept importieren' }).click();
  await page.waitForURL(/#\/import$/);
});
