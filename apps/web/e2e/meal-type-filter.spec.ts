import { expect, test, type Page } from '@playwright/test';
import { createRecipe, openEditor, skipOnboarding } from './helpers';

/** Creates a recipe and sets exactly these meal types in the editor ("Gerichtart"). */
async function recipeWithMealTypes(page: Page, title: string, types: string[]) {
  await createRecipe(page, { title, ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await openEditor(page);
  // the form fills in after loading; a click before that would be lost
  await expect(page.getByLabel('Titel')).toHaveValue(title);
  const group = page.getByRole('group', { name: 'Gerichtart' });
  for (const chip of await group.getByRole('button').all()) {
    const label = (await chip.textContent())?.trim() ?? '';
    const on = (await chip.getAttribute('aria-pressed')) === 'true';
    if (on !== types.includes(label)) await chip.click();
  }
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
}

test('meal type filter after "Favoriten", with "Ohne Angabe", on the start page and in "Zufall" (F51)', async ({ page }) => {
  await skipOnboarding(page);
  await recipeWithMealTypes(page, 'Gurkensalat', ['Salat']);
  await recipeWithMealTypes(page, 'Linsensuppe', ['Suppe', 'Hauptgericht']);
  await recipeWithMealTypes(page, 'Apfelkuchen', ['Dessert']);
  await recipeWithMealTypes(page, 'Ohne Art', []);

  await page.goto('./#/');
  const bar = page.getByRole('group', { name: 'Filter' });
  const chips = bar.getByRole('button');
  await expect(chips.nth(1)).toHaveText('Favoriten');
  await expect(chips.nth(2)).toHaveText('Gerichtart');
  await expect(chips.nth(3)).toHaveText('Ernährung');

  const list = page.getByRole('main');
  await bar.getByRole('button', { name: 'Gerichtart' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salat', exact: true }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  // the active filter moves to the front
  await expect(chips.nth(1)).toHaveText('Salat');
  await expect(list.getByText('Gurkensalat')).toBeVisible();
  for (const other of ['Linsensuppe', 'Apfelkuchen', 'Ohne Art']) await expect(list.getByText(other)).toHaveCount(0);

  // "Ohne Angabe" is the last choice and can be combined
  await chips.nth(1).click();
  const options = page.getByRole('dialog').getByRole('button');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Ohne Angabe' })).toBeVisible();
  const labels = await options.allTextContents();
  expect(labels.indexOf('Ohne Angabe')).toBe(labels.indexOf('Getränk') + 1);
  await page.getByRole('dialog').getByRole('button', { name: 'Ohne Angabe' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(chips.nth(1)).toHaveText('Salat, Ohne Angabe');
  await expect(list.getByText('Gurkensalat')).toBeVisible();
  await expect(list.getByText('Ohne Art')).toBeVisible();
  await expect(list.getByText('Linsensuppe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Alle Filter zurücksetzen' }).first().click();

  // "Zufall" reads the same registry
  await page.goto('./#/random');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dessert', exact: true }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('button', { name: 'Gerichtart: Dessert' })).toBeVisible();
  await expect(page.getByText('Aus 1 passendem Rezept')).toBeVisible();
  await page.getByRole('button', { name: 'Überrasch mich' }).click();
  await expect(page.getByRole('heading', { name: 'Apfelkuchen' })).toBeVisible();
});
