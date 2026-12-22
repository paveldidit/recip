import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/** Meal plan (feedback no. 9, decisions 264–266). Self-written test recipes only. */

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

const today = (page: Page) => page.locator('section[aria-current="date"]');
const meal = (page: Page, name: string) => today(page).getByRole('group', { name: new RegExp(`^${name},`) });

async function openPlan(page: Page) {
  await page.goto('./#/'); // the recipe page has no bottom bar
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name: 'Plan' }).click();
  await expect(page.getByRole('heading', { name: 'Wochenplan' })).toBeVisible();
  await expect(today(page).getByText('Heute')).toBeVisible();
}

test('plan a recipe and a text from the plan, and a recipe from the recipe page', async ({ page }) => {
  await createRecipe(page, { title: 'Plan Linseneintopf', ingredients: '300 g Linsen\n1 Zwiebel', steps: 'Kochen.' });
  await openPlan(page);

  await today(page).getByRole('button', { name: /^Mittagessen am/ }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('searchbox').fill('linsen');
  await sheet.getByRole('button', { name: 'Plan Linseneintopf' }).click();
  await expect(meal(page, 'Mittagessen').getByRole('button', { name: /Plan Linseneintopf/ })).toContainText('2 Portionen');

  await today(page).getByRole('button', { name: /^Abendessen am/ }).click();
  await sheet.getByRole('searchbox').fill('Essen gehen');
  await sheet.getByRole('button', { name: '„Essen gehen“ ohne Rezept eintragen' }).click();
  await expect(meal(page, 'Abendessen').getByRole('button', { name: /Essen gehen/ })).toContainText('ohne Rezept');

  // a second dish in the same meal
  await today(page).getByRole('button', { name: /^Abendessen am/ }).click();
  await sheet.getByRole('button', { name: 'Plan Linseneintopf' }).click();
  await expect(meal(page, 'Abendessen').getByRole('listitem')).toHaveCount(2);

  // from the recipe page: "Weitere Aktionen" → "In den Wochenplan"
  await page.goto('./#/');
  await page.getByRole('link', { name: /Plan Linseneintopf/ }).first().click();
  await page.getByRole('button', { name: 'Weitere Aktionen' }).click();
  await page.getByRole('button', { name: 'In den Wochenplan' }).click();
  const add = page.getByRole('dialog', { name: 'In den Wochenplan' });
  await add.getByRole('button', { name: 'Frühstück' }).click();
  await add.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await add.getByRole('button', { name: 'Eintragen' }).click();
  await page.getByRole('button', { name: 'Plan öffnen' }).click();
  await expect(meal(page, 'Frühstück').getByRole('button', { name: /Plan Linseneintopf/ })).toContainText('3 Portionen');
});

test('move an entry, delete it and bring it back with "Rückgängig"', async ({ page }) => {
  await createRecipe(page, { title: 'Plan Gemüsecurry', ingredients: '1 Zucchini', steps: 'Kochen.' });
  await openPlan(page);
  await today(page).getByRole('button', { name: /^Mittagessen am/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Plan Gemüsecurry' }).click();

  await meal(page, 'Mittagessen').getByRole('button', { name: /Plan Gemüsecurry/ }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Verschieben' }).click();
  await sheet.getByRole('button', { name: 'Abendessen' }).click();
  await sheet.getByRole('button', { name: 'Verschieben' }).click();
  await expect(page.getByText(/^Verschoben auf Abendessen/)).toBeVisible();
  await expect(meal(page, 'Mittagessen').getByRole('listitem')).toHaveCount(0);
  const entry = meal(page, 'Abendessen').getByRole('button', { name: /Plan Gemüsecurry/ });
  await expect(entry).toBeVisible();

  await entry.click();
  await sheet.getByRole('button', { name: 'Löschen' }).click();
  await expect(entry).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(entry).toBeVisible();

  // the plan shows the week of the address; "Diese Woche" leads back
  await page.getByRole('button', { name: 'Nächste Woche' }).click();
  await expect(today(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Diese Woche' }).click();
  await expect(entry).toBeVisible();
});

test('the week goes on the shopping list in the planned servings, and only once', async ({ page }) => {
  await createRecipe(page, { title: 'Plan Nudelauflauf', ingredients: '250 g Nudeln\n1 Paprika\nSalz', steps: 'Backen.', servings: 2 });
  await openPlan(page);
  await today(page).getByRole('button', { name: /^Abendessen am/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Plan Nudelauflauf' }).click();
  await meal(page, 'Abendessen').getByRole('button', { name: /Plan Nudelauflauf/ }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await sheet.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await expect(meal(page, 'Abendessen').getByRole('button', { name: /Plan Nudelauflauf/ })).toContainText('4 Portionen');
  await sheet.getByRole('button', { name: 'Schließen' }).click();

  await page.getByRole('button', { name: 'Woche auf die Einkaufsliste' }).click();
  const week = page.getByRole('dialog', { name: 'Woche auf die Einkaufsliste' });
  await expect(week.getByRole('checkbox', { name: /Plan Nudelauflauf/ })).toHaveAttribute('aria-checked', 'true');
  await week.getByRole('button', { name: '1 Rezept auf die Einkaufsliste' }).click();
  await page.getByRole('button', { name: 'Liste öffnen' }).click();
  await expect(page.getByRole('heading', { name: 'Einkaufsliste' })).toBeVisible();
  await expect(page.getByText('500 g Nudeln')).toBeVisible();
  await expect(page.getByText('2 Paprika')).toBeVisible();
  await expect(page.getByText(/Aus: Plan Nudelauflauf/).first()).toBeVisible();
  await expect(page.getByText('Salz')).toHaveCount(0); // staples are left out by default

  // a second time the recipe is marked and not ticked
  await openPlan(page);
  await page.getByRole('button', { name: 'Woche auf die Einkaufsliste' }).click();
  const row = week.getByRole('checkbox', { name: /Plan Nudelauflauf/ });
  await expect(row).toHaveAttribute('aria-checked', 'false');
  await expect(row).toContainText('Schon auf der Einkaufsliste');
  await expect(week.getByRole('button', { name: '0 Rezepte auf die Einkaufsliste' })).toBeDisabled();
});
