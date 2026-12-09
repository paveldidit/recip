import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => skipOnboarding(page));

test('after editing and saving, "Zurück" leaves the recipe instead of showing it again (U26)', async ({ page }) => {
  await createRecipe(page, { title: 'Linsensuppe', ingredients: '200 g Linsen', steps: 'Kochen.' });
  await page.getByRole('button', { name: 'Weitere Aktionen' }).click();
  await page.getByRole('link', { name: 'Bearbeiten' }).click();
  await page.getByLabel('Titel').fill('Rote Linsensuppe');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Rote Linsensuppe', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
});

// Needs the demo seed (the e2e build is made with VITE_RECIP_DEMO=1).
test('the recipe list keeps its scroll position when coming back from a recipe (U22)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./#/?seed=many');
  await expect(page.getByText(/^10\d\d Rezepte$/)).toBeVisible({ timeout: 60_000 });
  await page.mouse.wheel(0, 3000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2500);
  const before = await page.evaluate(() => window.scrollY);
  const link = page.locator('a[href^="#/recipes/"]').filter({ visible: true }).nth(2);
  // a normal click scrolls the link into view first (it may sit under the bottom bar)
  await link.dispatchEvent('click');
  await expect(page).toHaveURL(/#\/recipes\//);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/(\?seed=many)?$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 50);
});
