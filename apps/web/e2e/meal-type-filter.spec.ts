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

test('meal types are tabs on the start page and a filter in "Zufall" (F51, decision 261)', async ({ page }) => {
  await skipOnboarding(page);
  await recipeWithMealTypes(page, 'Gurkensalat', ['Salat']);
  await recipeWithMealTypes(page, 'Linsensuppe', ['Suppe', 'Hauptgericht']);
  await recipeWithMealTypes(page, 'Apfelkuchen', ['Dessert']);
  await recipeWithMealTypes(page, 'Ohne Art', []);

  await page.goto('./#/');
  // the tabs replace the filter chip on the start page (decision 261)
  const bar = page.getByRole('group', { name: 'Filter' });
  await expect(bar.getByRole('button').nth(1)).toHaveText('Favoriten');
  await expect(bar.getByRole('button', { name: 'Gerichtart' })).toHaveCount(0);
  const tabs = page.getByRole('tablist', { name: 'Gerichtart' }).getByRole('tab');
  const tab = (name: string) => page.getByRole('tab', { name: new RegExp(`^${name},`) });
  await expect(tabs.first()).toHaveText('Alle4');
  await expect(tabs.last()).toHaveText('Ohne Angabe1');
  await expect(tab('Alle')).toHaveAttribute('aria-selected', 'true');

  const list = page.getByRole('main');
  await tab('Salat').click();
  await expect(tab('Salat')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('Alle')).toHaveAttribute('aria-selected', 'false');
  await expect(list.getByText('Gurkensalat')).toBeVisible();
  for (const other of ['Linsensuppe', 'Apfelkuchen', 'Ohne Art']) await expect(list.getByText(other)).toHaveCount(0);
  // a tab is not counted as a filter
  await expect(page.getByText('1 Filter aktiv')).toHaveCount(0);

  // a recipe with two meal types is in both tabs, one tap switches
  for (const name of ['Suppe', 'Hauptgericht']) {
    await tab(name).click();
    await expect(list.getByText('Linsensuppe')).toBeVisible();
    await expect(list.getByText('Gurkensalat')).toHaveCount(0);
  }
  await tab('Ohne Angabe').click();
  await expect(list.getByText('Ohne Art')).toBeVisible();
  await expect(list.getByText('Linsensuppe')).toHaveCount(0);
  await tab('Alle').click();
  await expect(list.getByText('4 Rezepte')).toBeVisible();

  // "Zufall" reads the same registry
  await page.goto('./#/random');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dessert', exact: true }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('button', { name: 'Gerichtart: Dessert' })).toBeVisible();
  await expect(page.getByText('Aus 1 passendem Rezept')).toBeVisible();
  await page.getByRole('button', { name: 'Überrasch mich' }).click();
  await expect(page.getByRole('heading', { name: 'Apfelkuchen' })).toBeVisible();

  // the choice is shared: the start page shows it as the open tab
  await page.goto('./#/');
  await expect(tab('Dessert')).toHaveAttribute('aria-selected', 'true');
});
