import { expect, test } from '@playwright/test';
import { createRecipe, ingredientsList, openEditor, skipOnboarding } from './helpers';

/** Ingredients in the editor as a list with a sheet per ingredient (decisions 229, 230). Self-written example. */

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('change amount and assignment of one ingredient, save, reopen', async ({ page }) => {
  await createRecipe(page, {
    title: 'Pilzpfanne zum Testen',
    ingredients: '200 g Champignons\n1 Zwiebel',
    steps: 'Alles braten.',
  });
  await openEditor(page);
  const rows = await ingredientsList(page);
  await expect(rows.getByRole('button', { name: /200 g Champignons/ })).toContainText(
    '→ Champignon',
  );

  await rows.getByRole('button', { name: /200 g Champignons/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Zutat bearbeiten' });
  await expect(sheet.getByLabel('Name')).toHaveValue('Champignons');
  await expect(sheet.getByLabel('Einheit')).toHaveValue('g');
  await sheet.getByLabel('Menge').fill('250');
  await sheet.getByRole('button', { name: 'Zuordnung ändern' }).click();
  const assign = page.getByRole('dialog', { name: 'Zutat zuordnen' });
  await assign.getByLabel('Zutat suchen').fill('Austernpilz');
  await assign.getByRole('button', { name: /^Austernpilz/ }).click();
  await expect(sheet.getByTestId('ingredient-match')).toHaveText('Austernpilz');
  // "Champignons" is a catalog name: the assignment holds only for this recipe
  await expect(
    sheet.getByText(
      '„Champignons“ ist schon ein Name im Katalog. Die Zuordnung gilt deshalb nur für dieses Rezept.',
    ),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(
    page.getByText('Zugeordnet: „Champignons“ → Austernpilz, nur in diesem Rezept'),
  ).toBeVisible();
  const row = rows.getByRole('button', { name: /250 g Champignons/ });
  await expect(row).toContainText('→ Austernpilz');

  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  await expect(page.locator('main').getByText('250 g', { exact: false }).first()).toBeVisible();

  await openEditor(page);
  await expect(
    page.getByTestId('ingredient-rows').getByRole('button', { name: /250 g Champignons/ }),
  ).toContainText('→ Austernpilz');
});

test('delete with undo, add, move, and switch between list and text without losing lines', async ({
  page,
}) => {
  await createRecipe(page, {
    title: 'Zwiebelreis zum Testen',
    ingredients: '200 g Reis\n1 Zwiebel\nFür die Soße:\n2 EL Sojasoße',
    steps: 'Kochen.',
  });
  await openEditor(page);
  const rows = await ingredientsList(page);
  await expect(rows.getByRole('button', { name: 'Für die Soße', exact: true })).toBeVisible();

  // delete and undo
  await rows.getByRole('button', { name: /1 Zwiebel/ }).click();
  await page
    .getByRole('dialog', { name: 'Zutat bearbeiten' })
    .getByRole('button', { name: 'Löschen' })
    .click();
  await expect(rows.getByRole('button', { name: /1 Zwiebel/ })).toHaveCount(0);
  await expect(page.getByText('„Zwiebel“ gelöscht')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(rows.getByRole('button', { name: /1 Zwiebel/ })).toBeVisible();

  // add at the end
  await page.getByRole('button', { name: 'Zutat hinzufügen' }).click();
  const add = page.getByRole('dialog', { name: 'Neue Zutat' });
  await add.getByLabel('Menge').fill('1');
  await add.getByLabel('Einheit').selectOption('TL');
  await add.getByLabel('Name').fill('Sesam');
  await add.getByLabel('Notiz').fill('geröstet');
  await add.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(rows.getByRole('button', { name: /1 TL Sesam, geröstet/ })).toBeVisible();

  // move "Reis" down below "Zwiebel"
  await rows.getByRole('button', { name: 'Reis nach unten' }).click();
  await expect(
    rows
      .getByRole('button')
      .filter({ hasText: /Zwiebel|Reis/ })
      .first(),
  ).toContainText('Zwiebel');
  await expect(rows.getByRole('button', { name: 'Zwiebel nach oben' })).toBeDisabled();

  // text view shows every line; back to the list loses nothing
  await page.getByRole('button', { name: 'Als Text bearbeiten' }).click();
  await expect(page.getByRole('textbox', { name: 'Zutaten' })).toHaveValue(
    '1 Zwiebel\n200 g Reis\nFür die Soße:\n2 EL Sojasoße\n1 TL Sesam, geröstet',
  );
  await page.getByRole('button', { name: 'Als Liste bearbeiten' }).click();
  await expect(rows.getByRole('listitem')).toHaveCount(5);

  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  await expect(page.getByText('Sesam', { exact: false }).first()).toBeVisible();
});

test('the device remembers the text view', async ({ page }) => {
  await page.goto('./#/');
  await page
    .locator('main header')
    .first()
    .getByRole('button', { name: 'Rezept erstellen' })
    .click();
  await expect(page.getByRole('button', { name: 'Zutat hinzufügen' })).toBeVisible();
  await page.getByRole('button', { name: 'Als Text bearbeiten' }).click();
  await expect(page.getByRole('textbox', { name: 'Zutaten' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Zutaten' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Als Liste bearbeiten' })).toBeVisible();
});
