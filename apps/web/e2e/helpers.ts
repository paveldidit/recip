import type { Page } from '@playwright/test';

/** Skip the first-start onboarding (escape hatch used only by tests). */
export async function skipOnboarding(page: Page) {
  await page.addInitScript(() => localStorage.setItem('recip:skipOnboarding', '1'));
}

/** Creates a recipe through the manual form and returns to its detail page. */
export async function createRecipe(page: Page, opts: { title: string; ingredients: string; steps: string; servings?: number }) {
  // through the "+" menu: a manual hash change to #/recipes/new (POP) leaves "Speichern" disabled
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Rezept hinzufügen' }).click();
  await page.getByRole('link', { name: 'Neues Rezept' }).click();
  await page.getByLabel('Titel').fill(opts.title);
  if (opts.servings) await page.getByLabel('Portionen', { exact: true }).fill(String(opts.servings));
  await page.getByRole('textbox', { name: 'Zutaten' }).fill(opts.ingredients);
  await page.getByRole('textbox', { name: 'Zubereitung' }).fill(opts.steps);
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
}
