import type { Page } from '@playwright/test';

/** Skip the first-start onboarding (escape hatch used only by tests). */
export async function skipOnboarding(page: Page) {
  await page.addInitScript(() => localStorage.setItem('recip:skipOnboarding', '1'));
}

/** Creates a recipe through the manual form and returns to its detail page. */
export async function createRecipe(page: Page, opts: { title: string; ingredients: string; steps: string; servings?: number }) {
  // through the header button: a manual hash change to #/recipes/new (POP) leaves "Speichern" disabled
  await page.goto('./#/');
  await page.locator('main header').first().getByRole('button', { name: 'Rezept erstellen' }).click();
  await page.getByLabel('Titel').fill(opts.title);
  if (opts.servings) await page.getByLabel('Portionen', { exact: true }).fill(String(opts.servings));
  await page.getByRole('textbox', { name: 'Zutaten' }).fill(opts.ingredients);
  await page.getByRole('textbox', { name: 'Zubereitung' }).fill(opts.steps);
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
}

/** Opens the editor from a recipe's detail page through the visible "Bearbeiten" button (U34). */
export async function openEditor(page: Page) {
  await page.locator('main').getByRole('link', { name: 'Bearbeiten' }).first().click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit$/);
}

/** Sets up the import service at `https://worker.test` (its answers are faked with `page.route`). */
export async function configureWorker(page: Page) {
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.getByText('Import-Dienst gespeichert.').waitFor();
}
