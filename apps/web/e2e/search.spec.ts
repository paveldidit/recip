import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test('search words act as filters, English ingredient names and word parts are found (U9, U10)', async ({ page }) => {
  await skipOnboarding(page);
  await createRecipe(page, { title: 'Kürbissuppe', ingredients: '1 Kürbis\n2 Knoblauchzehen', steps: 'Kochen.' });
  await createRecipe(page, { title: 'Linsen mit Speck', ingredients: '200 g Linsen\n100 g Speck', steps: 'Kochen.' });
  await page.goto('./#/');
  const search = page.getByRole('searchbox');
  const list = page.getByRole('main');

  await search.fill('suppe');
  await expect(list.getByText('Kürbissuppe')).toBeVisible();

  await search.fill('garlic');
  await expect(list.getByText('Kürbissuppe')).toBeVisible();
  await expect(list.getByText('Linsen mit Speck')).toHaveCount(0);

  await search.fill('vegan kürbis');
  await expect(page.getByText('Als Filter erkannt: Vegan')).toBeVisible();
  await expect(list.getByText('Kürbissuppe')).toBeVisible();

  await search.fill('linsen kürbis');
  await expect(page.getByText('Kein Rezept passt zu allen Suchwörtern. Ähnliche Rezepte:')).toBeVisible();
  await expect(list.getByText('2 Rezepte')).toBeVisible();
});
