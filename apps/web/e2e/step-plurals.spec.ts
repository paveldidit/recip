import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/** Singular and plural in the step text when the servings change (F70, decision 283). Invented recipe. */
const recipe = {
  title: 'Zwiebelfladen',
  servings: 2,
  ingredients: '1 Zwiebel\n2 Eier\n1 Dose Tomaten\n250 g Mehl',
  steps: ['1 Zwiebel würfeln und 10 Minuten braten.', 'Das Mehl mit 2 Eiern verkneten.', '1 Dose Tomaten zugeben.'].join('\n'),
};

const original = recipe.steps.split('\n');
const doubled = ['2 Zwiebeln würfeln und 10 Minuten braten.', 'Das Mehl mit 4 Eiern verkneten.', '2 Dosen Tomaten zugeben.'];
const halved = ['½ Zwiebel würfeln und 10 Minuten braten.', 'Das Mehl mit 1 Ei verkneten.', '½ Dose Tomaten zugeben.'];

async function expectSteps(page: Page, steps: string[]) {
  for (const s of steps) await expect(page.getByText(s)).toBeVisible();
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  for (const [i, s] of steps.entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText(`Schritt ${i + 1} von 3`)).toBeVisible();
    await expect(page.getByText(s)).toBeVisible();
    // the timer stays with its number
    if (i === 0) await expect(page.getByRole('button', { name: /10 Minuten/ })).toBeVisible();
  }
}

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
  await createRecipe(page, recipe);
});

test('unchanged servings keep the text as written', async ({ page }) => {
  await expectSteps(page, original);
});

test('double servings show the plural on the recipe page and in the cooking mode', async ({ page }) => {
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await expectSteps(page, doubled);
});

test('half servings show the singular on the recipe page and in the cooking mode', async ({ page }) => {
  await page.getByRole('button', { name: 'Portionen verringern' }).click();
  await expectSteps(page, halved);
});
