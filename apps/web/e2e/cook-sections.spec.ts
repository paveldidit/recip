import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/** Cooking mode of a recipe whose sections share ingredients (F65–F67, decisions 279, 280). Invented recipe. */
const recipe = {
  title: 'Schmandkuchen',
  servings: 2,
  ingredients: 'Für den Teig:\n250 g Mehl\n100 g Zucker\n3 EL Rapsöl\nFür den Guss:\n200 g Schmand\n30 g Zucker\n1 EL Rapsöl',
  steps: [
    'Zucker abwiegen.',
    'Mehl mit Zucker und 2 EL Rapsöl verkneten.',
    'Während der Teig ruht und das Mehl quillt, Schmand mit Zucker verrühren.',
    'Mit etwas Rapsöl beträufeln.',
    '2 EL Rapsöl abmessen.',
  ].join('\n'),
};

const rows = (page: Page) => page.getByRole('region', { name: 'Dafür brauchst du' }).getByRole('listitem');
async function next(page: Page, n: number) {
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText(`Schritt ${n} von 5`)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
  await createRecipe(page, recipe);
});

test('shows the ingredient of the matching section, both with their heading when unclear', async ({ page }) => {
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page.getByText('Schritt 1 von 5')).toBeVisible();
  // nothing tells the two apart: both, with their section
  await expect(rows(page)).toHaveText([/^Zucker\s*Für den Teig\s*100 g$/, /^Zucker\s*Für den Guss\s*30 g$/]);
  await next(page, 2);
  await expect(rows(page)).toHaveText([/^Mehl\s*250 g$/, /^Zucker\s*100 g$/, /^Rapsöl\s*2 EL\s*von 3 EL$/]);
  // what rests meanwhile is not needed
  await next(page, 3);
  await expect(rows(page)).toHaveText([/^Schmand\s*200 g$/, /^Zucker\s*30 g$/]);
  await expect(page.getByText('Während der Teig ruht und das Mehl quillt')).toBeVisible();
  // "etwas": the name only
  await next(page, 4);
  await expect(rows(page)).toHaveText([/^Rapsöl$/]);
  // the step names the amount, but not the section: once, without "von …"
  await next(page, 5);
  await expect(rows(page)).toHaveText([/^Rapsöl\s*2 EL$/]);
});

test('text and list scale together with the servings, on the recipe page too', async ({ page }) => {
  const scaled = page.getByText('Mehl mit Zucker und 4 EL Rapsöl verkneten.');
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await expect(scaled).toBeVisible();
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page.getByText('Schritt 1 von 5')).toBeVisible();
  await next(page, 2);
  await expect(scaled).toBeVisible();
  await expect(rows(page)).toHaveText([/^Mehl\s*500 g$/, /^Zucker\s*200 g$/, /^Rapsöl\s*4 EL\s*von 6 EL$/]);
  for (const n of [3, 4, 5]) await next(page, n);
  await expect(page.getByText('4 EL Rapsöl abmessen.')).toBeVisible();
  await expect(rows(page)).toHaveText([/^Rapsöl\s*4 EL$/]);
});
