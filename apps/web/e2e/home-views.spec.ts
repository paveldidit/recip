import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('"Alle auswählen" selects every recipe shown and the delete question names the number (decision 169)', async ({ page }) => {
  await createRecipe(page, { title: 'Alle Suppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await createRecipe(page, { title: 'Alle Salat', ingredients: '1 Gurke', steps: 'Schneiden.' });
  await createRecipe(page, { title: 'Alle Kuchen', ingredients: '1 Apfel', steps: 'Backen.' });
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
  await expect(page.getByText('0 ausgewählt')).toBeVisible();

  await page.getByRole('button', { name: 'Alle auswählen' }).click();
  await expect(page.getByText('3 ausgewählt')).toBeVisible();
  for (const box of await page.getByRole('checkbox').all()) await expect(box).toHaveAttribute('aria-checked', 'true');

  // when all are selected, the same button clears the selection
  await page.getByRole('button', { name: 'Keine auswählen' }).click();
  await expect(page.getByText('0 ausgewählt')).toBeVisible();
  await page.getByRole('button', { name: 'Alle auswählen' }).click();

  await page.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '3 Rezepte löschen?' })).toBeVisible();
});
