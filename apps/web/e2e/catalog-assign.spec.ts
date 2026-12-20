import { expect, test } from '@playwright/test';
import { ingredientsTextbox, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

async function openNewRecipe(page: import('@playwright/test').Page, ingredients: string) {
  await page.goto('./#/');
  await page.locator('main header').first().getByRole('button', { name: 'Rezept erstellen' }).click();
  await page.getByLabel('Titel').fill('Zuordnungstest');
  await (await ingredientsTextbox(page)).fill(ingredients);
}

test('a new ingredient takes the search word, the line becomes its synonym, and it can be edited right away (F14)', async ({ page }) => {
  await openNewRecipe(page, '1 Glas rote Blubberpaste');
  await page.getByRole('button', { name: 'Zuordnen' }).click();
  const sheet = page.getByRole('dialog', { name: 'Zutat zuordnen' });
  await sheet.getByLabel('Zutat suchen').fill('Blubberpaste');
  await sheet.getByRole('button', { name: '„Blubberpaste“ als neue Zutat anlegen' }).click();
  await expect(sheet.getByText('„rote Blubberpaste“ wird als Synonym gespeichert.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Neue Zutat „Blubberpaste“ angelegt, „rote Blubberpaste“ als Synonym gemerkt')).toBeVisible();
  await expect(page.getByText('→ Blubberpaste')).toBeVisible();

  await page.getByRole('button', { name: 'Im Katalog bearbeiten' }).click();
  const edit = page.getByRole('dialog', { name: 'Zutat bearbeiten' });
  await expect(edit.getByLabel('Name')).toHaveValue('Blubberpaste');
  await expect(edit.getByLabel('Synonyme')).toHaveValue('rote Blubberpaste');
  await edit.getByLabel('Ernährungsform').selectOption('vegetarian');
  await edit.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Zutat gespeichert.')).toBeVisible();

  await page.goto('./#/settings/catalog');
  await page.getByPlaceholder('Zutat suchen').fill('blubber');
  await expect(page.locator('main li').first()).toContainText('Vegetarisch');
});

test('with an empty search field the new ingredient keeps the line name; assigning offers the catalog too (F14)', async ({ page }) => {
  await openNewRecipe(page, '1 Prise Wuselkraut\n1 Bund Flimmerling');
  await page.getByRole('button', { name: 'Zuordnen' }).first().click();
  let sheet = page.getByRole('dialog', { name: 'Zutat zuordnen' });
  await sheet.getByLabel('Zutat suchen').fill('');
  await sheet.getByRole('button', { name: '„Wuselkraut“ als neue Zutat anlegen' }).click();
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Gemerkt: „Wuselkraut“ → Wuselkraut')).toBeVisible();

  await page.getByRole('button', { name: 'Zuordnen' }).first().click();
  sheet = page.getByRole('dialog', { name: 'Zutat zuordnen' });
  await sheet.getByLabel('Zutat suchen').fill('Kresse');
  await sheet.getByRole('button', { name: /^Kresse/ }).first().click();
  await expect(page.getByText(/Gemerkt: „Flimmerling“ →/)).toBeVisible();
  await page.getByRole('button', { name: 'Im Katalog bearbeiten' }).click();
  await expect(page.getByRole('dialog', { name: 'Zutat bearbeiten' }).getByLabel('Synonyme')).toHaveValue(/flimmerling/);
});
