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

test('time filter has quick choices; active filters move to the front and can be reset (section 3)', async ({ page }) => {
  await createRecipe(page, { title: 'Filtersuppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await page.goto('./#/');
  const bar = page.getByRole('group', { name: 'Filter' });
  await bar.getByRole('button', { name: /Max\. Zeit|Zeit/ }).click();
  await page.getByRole('button', { name: 'bis 30 Min.' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  const chips = bar.getByRole('button');
  await expect(chips.nth(1)).toHaveText(/≤ 30 Min\./);
  await expect(page.getByText('1 Filter aktiv')).toBeVisible();
  await page.getByRole('button', { name: 'Alle Filter zurücksetzen' }).first().click();
  await expect(page.getByText('1 Filter aktiv')).toHaveCount(0);
});

test('shopping list: categories, and a ticked item stays in place for a moment (section 3)', async ({ page }) => {
  await page.goto('./#/shopping');
  const input = page.getByLabel('Artikel hinzufügen');
  for (const x of ['Milch', 'Zwiebel', 'Spülmittel']) {
    await input.fill(x);
    await input.press('Enter');
  }
  const headings = page.locator('main h2');
  await expect(headings).toHaveText(['Gemüse', 'Milchprodukte & Eier', 'Sonstiges']);
  await page.getByRole('checkbox', { name: /Zwiebel/ }).click();
  // still under "Gemüse" right after the tap, under "Erledigt" a moment later
  await expect(headings).toHaveText(['Gemüse', 'Milchprodukte & Eier', 'Sonstiges']);
  await expect(headings).toHaveText(['Milchprodukte & Eier', 'Sonstiges', 'Erledigt'], { timeout: 5000 });
});
