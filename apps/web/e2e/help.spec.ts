import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test('"Mehr" leads to a help page with topics that open on tap (U46)', async ({ page }) => {
  await skipOnboarding(page);
  await page.goto('./#/more');
  await page.getByRole('link', { name: 'Hilfe' }).click();
  await expect(page.getByRole('heading', { name: 'Hilfe', level: 1 })).toBeVisible();
  const text = page.getByText('Zum Löschen einen Eintrag nach links wischen', { exact: false });
  await expect(text).toBeHidden();
  await page.getByText('Einkaufsliste', { exact: true }).click();
  await expect(text).toBeVisible();
});
