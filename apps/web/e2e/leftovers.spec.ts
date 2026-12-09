import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test('leftovers take comma lists and typos, Hähnchen covers Hähnchenbrust (U11, U12)', async ({ page }) => {
  await skipOnboarding(page);
  await createRecipe(page, { title: 'Hähnchen-Reis-Pfanne', ingredients: '300 g Hähnchenbrust\n200 g Reis\n1 Zwiebel', steps: 'Braten.' });
  await page.goto('./#/leftovers');
  const input = page.getByRole('textbox', { name: 'Zutat hinzufügen' });

  await input.fill('reis, hähnchen und zwibel');
  await input.press('Enter');
  const chips = page.getByRole('button', { name: /^(?!Alle ).+ entfernen$/ });
  await expect(chips).toHaveText(['Reis', 'Hähnchen', 'Zwiebel']);
  await expect(page.getByText('3 von 3 Zutaten')).toBeVisible();
  await expect(page.getByText('Nichts fehlt – ihr habt alles da.')).toBeVisible();

  // without filters there is no hint to change them
  await page.getByRole('button', { name: 'Alle entfernen' }).click();
  await input.fill('Lachs');
  await input.press('Enter');
  await expect(page.getByText('Kein Rezept gefunden')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filter zurücksetzen' })).toHaveCount(0);
});
