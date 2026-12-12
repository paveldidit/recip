import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('plain messages leave with their page; the cooking mode hints at the swipe (section 3)', async ({ page }) => {
  await createRecipe(page, { title: 'Hinweissuppe', ingredients: '1 Zwiebel', steps: 'Zwiebel schneiden.\nKochen.' });
  await expect(page.getByText('Rezept gespeichert')).toBeVisible();
  await page.waitForTimeout(1100);
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page.getByText('Rezept gespeichert')).toHaveCount(0);
  await expect(page.getByText('Zum nächsten Schritt nach links wischen', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText('Zum nächsten Schritt nach links wischen', { exact: false })).toHaveCount(0);
});

test('the export says where the file is (section 3)', async ({ page }) => {
  await page.goto('./#/settings/backup');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Daten exportieren' }).click();
  await download;
  await expect(page.getByText(/Gespeichert als „recip-backup-\d{4}-\d{2}-\d{2}\.json“ bei den Downloads/)).toBeVisible();
});
