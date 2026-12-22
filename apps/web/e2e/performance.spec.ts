import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

// Needs the demo seed (the e2e build is made with VITE_RECIP_DEMO=1).
test('recipe list stays fast with 1000+ recipes', async ({ page }) => {
  test.setTimeout(90_000);
  await skipOnboarding(page);
  await page.goto('./#/?seed=many');
  await expect(page.getByText(/^10\d\d Rezepte$/)).toBeVisible({ timeout: 60_000 });
  // searching must answer quickly
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Suche öffnen' }).click();
  await page.getByRole('searchbox').fill('suppe');
  await expect(page.getByText(/Rezepte?$/).first()).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(2000);
  // only a window of rows is rendered (virtualised list)
  const rows = await page.locator('a[href^="#/recipes/"]').count();
  expect(rows).toBeLessThan(80);
});
