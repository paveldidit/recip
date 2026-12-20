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
  await expect(headings).toHaveText(['Gemüse · 1', 'Milchprodukte & Eier · 1', 'Sonstiges · 1']);
  await page.getByRole('checkbox', { name: /Zwiebel/ }).click();
  // still under "Gemüse" right after the tap, under "Erledigt" after the pause (decision 233)
  await expect(headings).toHaveText(['Gemüse · 1', 'Milchprodukte & Eier · 1', 'Sonstiges · 1']);
  await expect(headings).toHaveText(['Milchprodukte & Eier · 1', 'Sonstiges · 1', 'Erledigt (1)'], { timeout: 5000 });
});

test('servings can be typed; switching the person of this phone asks first (section 3)', async ({ page }) => {
  await createRecipe(page, { title: 'Portionssuppe', ingredients: '200 g Linsen', steps: 'Kochen.', servings: 2 });
  await page.getByRole('button', { name: /Portionen: 2 Portionen, zum Eintippen antippen/ }).click();
  const field = page.getByRole('textbox', { name: 'Portionen' });
  await field.fill('12');
  await field.press('Enter');
  await expect(page.getByText('12 Portionen')).toBeVisible();
  await expect(page.getByText(/^(1,2 kg|1\.200 g)$/)).toBeVisible();

  await page.goto('./#/settings/profile');
  await page.getByLabel('Person 1').fill('Anna');
  await page.getByLabel('Person 2').fill('Ben');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('radio', { name: 'Anna' }).click();
  await expect(page.getByRole('radio', { name: 'Anna' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Ben' }).click();
  await expect(page.getByText('Dieses Handy Ben zuordnen?')).toBeVisible();
  await page.getByRole('button', { name: 'Zuordnen' }).click();
  await expect(page.getByRole('radio', { name: 'Ben' })).toHaveAttribute('aria-checked', 'true');
});

test('ingredient catalog can be browsed by category and forgives typos (section 3)', async ({ page }) => {
  await page.goto('./#/settings/catalog');
  await page.getByRole('button', { name: /^Gemüse \(\d+\)$/ }).click();
  await expect(page.getByRole('button', { name: /^Zwiebel/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Alle Kategorien' }).click();
  await page.getByPlaceholder('Zutat suchen').fill('zwibel');
  await expect(page.locator('main li').first()).toContainText('Zwiebel');
});
