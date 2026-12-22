import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/** Singular and plural in the step text, the ingredient list and "Dafür brauchst du" when the servings change (F70, decision 283). Invented recipe. */
const recipe = {
  title: 'Zwiebelfladen',
  servings: 2,
  ingredients: '1 Zwiebel\n2 Eier\n1 Dose Tomaten\n250 g Mehl',
  steps: ['1 Zwiebel würfeln und 10 Minuten braten.', 'Das Mehl mit 2 Eiern verkneten.', '1 Dose Tomaten zugeben.'].join('\n'),
};

const original = recipe.steps.split('\n');
const doubled = ['2 Zwiebeln würfeln und 10 Minuten braten.', 'Das Mehl mit 4 Eiern verkneten.', '2 Dosen Tomaten zugeben.'];
const halved = ['½ Zwiebel würfeln und 10 Minuten braten.', 'Das Mehl mit 1 Ei verkneten.', '½ Dose Tomaten zugeben.'];

/** Rows of the ingredient list; under "Dafür brauchst du" each step shows the ones it names. */
const box = (page: Page) => page.getByRole('region', { name: 'Dafür brauchst du' }).getByRole('listitem');

async function expectSteps(page: Page, steps: string[], list: RegExp[], boxes: RegExp[][]) {
  await expect(page.getByRole('checkbox')).toHaveText(list);
  for (const s of steps) await expect(page.getByText(s)).toBeVisible();
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  for (const [i, s] of steps.entries()) {
    if (i > 0) await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText(`Schritt ${i + 1} von 3`)).toBeVisible();
    await expect(page.getByText(s)).toBeVisible();
    await expect(box(page)).toHaveText(boxes[i]!);
    // the timer stays with its number
    if (i === 0) await expect(page.getByRole('button', { name: /10 Minuten/ })).toBeVisible();
  }
}

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
  await createRecipe(page, recipe);
});

test('unchanged servings keep the text as written', async ({ page }) => {
  await expectSteps(
    page,
    original,
    [/^Zwiebel\s*1$/, /^Eier\s*2$/, /^Tomaten\s*1 Dose$/, /^Mehl\s*250 g$/],
    [[/^Zwiebel\s*1$/], [/^Eier\s*2$/, /^Mehl\s*250 g$/], [/^Tomaten\s*1 Dose$/]],
  );
});

test('double servings show the plural on the recipe page and in the cooking mode', async ({ page }) => {
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await expectSteps(
    page,
    doubled,
    [/^Zwiebeln\s*2$/, /^Eier\s*4$/, /^Tomaten\s*2 Dosen$/, /^Mehl\s*500 g$/],
    [[/^Zwiebeln\s*2$/], [/^Eier\s*4$/, /^Mehl\s*500 g$/], [/^Tomaten\s*2 Dosen$/]],
  );
});

test('half servings show the singular on the recipe page and in the cooking mode', async ({ page }) => {
  await page.getByRole('button', { name: 'Portionen verringern' }).click();
  await expectSteps(
    page,
    halved,
    [/^Zwiebel\s*½$/, /^Ei\s*1$/, /^Tomaten\s*½ Dose$/, /^Mehl\s*125 g$/],
    [[/^Zwiebel\s*½$/], [/^Ei\s*1$/, /^Mehl\s*125 g$/], [/^Tomaten\s*½ Dose$/]],
  );
});

test('the shopping list gets the names of the recipe, also with changed servings', async ({ page }) => {
  await page.getByRole('button', { name: 'Portionen verringern' }).click();
  await expect(page.getByRole('checkbox', { name: /^Ei\s*1$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Zutaten hinzufügen/ }).click();
  await expect(page.getByText(/auf die Einkaufsliste gesetzt/)).toBeVisible();
  await page.goto('./#/shopping');
  await expect(page.getByRole('checkbox', { name: /1 Eier/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /½ Zwiebel/ })).toBeVisible();
});
