import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

async function deleteOpenRecipe(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Weitere Aktionen' }).click();
  await page.getByRole('button', { name: 'Rezept löschen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click();
  await expect(page).toHaveURL(/#\/$/);
}

test('a deleted recipe comes back via "Rückgängig" and via "Zuletzt gelöscht" (U4)', async ({ page }) => {
  await createRecipe(page, { title: 'Löschtest Eintopf', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await deleteOpenRecipe(page);
  await expect(page.getByText('Rezept gelöscht')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('heading', { name: 'Löschtest Eintopf' })).toBeVisible();

  await deleteOpenRecipe(page);
  await page.goto('./#/more');
  await page.getByRole('link', { name: 'Zuletzt gelöscht' }).click();
  await expect(page.getByText('Löschtest Eintopf')).toBeVisible();
  await expect(page.getByText('Noch 30 Tage')).toBeVisible();
  await page.getByRole('button', { name: '„Löschtest Eintopf“ wiederherstellen' }).click();
  await expect(page.getByRole('heading', { name: 'Löschtest Eintopf' })).toBeVisible();
});

test('multi-select on the start page deletes the chosen recipes after asking, with undo', async ({ page }) => {
  await createRecipe(page, { title: 'Auswahl Suppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await createRecipe(page, { title: 'Auswahl Salat', ingredients: '1 Gurke', steps: 'Schneiden.' });
  await createRecipe(page, { title: 'Auswahl Bleibt', ingredients: '1 Apfel', steps: 'Essen.' });
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Auswählen' }).click();
  await page.getByRole('checkbox', { name: 'Auswahl Suppe auswählen' }).click();
  await page.getByRole('checkbox', { name: 'Auswahl Salat auswählen' }).click();
  await page.getByRole('button', { name: 'Löschen' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: '2 Rezepte löschen?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Löschen' }).click();

  // selection mode ends, both recipes are gone, the third stays
  await expect(page.getByRole('button', { name: 'Auswählen' })).toBeVisible();
  await expect(page.getByText('2 Rezepte gelöscht')).toBeVisible();
  await expect(page.getByText('Auswahl Suppe')).toHaveCount(0);
  await expect(page.getByText('Auswahl Salat')).toHaveCount(0);
  await expect(page.getByText('Auswahl Bleibt')).toBeVisible();

  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByText('Auswahl Suppe')).toBeVisible();
  await expect(page.getByText('Auswahl Salat')).toBeVisible();
});

test('shopping list keeps typed text, splits entries and can undo clearing (U5, U7)', async ({ page }) => {
  await page.goto('./#/shopping');
  const input = page.getByPlaceholder(/Mehl/);
  await input.fill('milch, brot und eier');
  await input.press('Enter');
  await input.fill('nudeln n bisschen salz');
  await input.press('Enter');
  for (const text of ['milch', 'brot', 'eier', 'nudeln n bisschen salz']) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.getByText(/4 offen/)).toBeVisible();

  await page.getByRole('button', { name: 'Mehr Optionen' }).click();
  await page.getByRole('button', { name: 'Liste leeren' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Entfernen' }).click();
  await expect(page.getByText('4 Einträge entfernt')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByText(/4 offen/)).toBeVisible();
});

test('a double tap adds the ingredients only once (U6)', async ({ page }) => {
  await createRecipe(page, { title: 'Doppeltipp-Kuchen', ingredients: '135 g Butter', steps: 'Backen.' });
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /Zutat(en)? hinzufügen/ }).dblclick();
  await expect(page.getByText('1 Zutat auf die Einkaufsliste gesetzt')).toBeVisible();
  await page.goto('./#/shopping');
  await expect(page.getByRole('heading', { name: 'Einkaufsliste' })).toBeVisible();
  await expect(page.getByText(/1 offen/)).toBeVisible();
  await expect(page.getByRole('main').getByText('135 g', { exact: true })).toHaveCount(1);
});

test('removing checked items counts combined rows once (U25)', async ({ page }) => {
  await page.goto('./#/shopping');
  const input = page.getByPlaceholder(/Mehl/);
  await input.fill('200 g Zucker');
  await input.press('Enter');
  await input.fill('100 g Zucker');
  await input.press('Enter');
  await expect(page.getByText(/1 offen/)).toBeVisible();
  await page.getByRole('checkbox', { name: /Zucker/ }).click();
  await page.getByRole('button', { name: 'Mehr Optionen' }).click();
  await page.getByRole('button', { name: /Abgehakte entfernen/ }).click();
  await expect(page.getByRole('dialog').getByText('1 erledigter Eintrag wird entfernt.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Entfernen' }).click();
  await expect(page.getByText('1 Eintrag entfernt')).toBeVisible();
});
