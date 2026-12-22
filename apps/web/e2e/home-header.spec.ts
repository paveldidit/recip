import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test('start page header: search, view, create and import are direct buttons (no add sheet, no tiles)', async ({ page }) => {
  await skipOnboarding(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  const header = page.locator('main header').first();
  const buttons = [header.getByRole('button', { name: 'Suche öffnen' }), header.getByRole('button', { name: /ansicht/i }), header.getByRole('button', { name: 'Rezept erstellen' }), header.getByRole('button', { name: 'Rezept importieren' })];
  for (const b of buttons) {
    await expect(b).toBeVisible();
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  await expect(page.getByRole('button', { name: 'Rezept hinzufügen' })).toHaveCount(0);
  // create and import look the same; the big tiles for Zufall and Reste are gone (both are in the bottom nav)
  expect(await buttons[2]!.getAttribute('class')).toBe(await buttons[3]!.getAttribute('class'));
  await expect(page.getByRole('link', { name: /Überrasch mich|Was muss weg/ })).toHaveCount(0);

  await buttons[2]!.click();
  await page.waitForURL(/#\/recipes\/new/);
  await page.goBack();
  await header.getByRole('button', { name: 'Rezept importieren' }).click();
  await page.waitForURL(/#\/import$/);
});

test('header buttons are icons with a name; the basket on the recipe page carries a word; editing is one tap away (U34)', async ({ page }) => {
  await skipOnboarding(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  const header = page.locator('main header').first();
  // no words under the header icons (feedback 13.12.2026, decision 168); the long name stays for screen readers
  for (const name of [/^Suche öffnen$/, /ansicht/i, /^Rezept erstellen$/, /^Rezept importieren$/]) {
    const b = header.getByRole('button', { name });
    await expect(b).toBeVisible();
    expect((await b.innerText()).trim()).toBe('');
  }

  await createRecipe(page, { title: 'Linsensuppe', ingredients: '200 g Linsen', steps: 'Kochen.' });
  await expect(page.getByRole('button', { name: 'Zur Einkaufsliste' }).getByText('Einkaufsliste')).toBeVisible();
  const edit = page.locator('main').getByRole('link', { name: 'Bearbeiten' });
  await expect(edit).toBeVisible();
  expect((await edit.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await edit.click();
  await page.waitForURL(/\/edit$/);
});

test('touch targets named in the usability test are at least 44 px (U44)', async ({ page }) => {
  await skipOnboarding(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await createRecipe(page, { title: 'Zielsuppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  for (const name of ['Portionen verringern', 'Portionen erhöhen']) {
    const box = (await page.getByRole('button', { name }).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await page.goto('./#/');
  const chip = page.getByRole('button', { name: 'Favoriten' });
  expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.goto('./#/import/screenshot');
  for (const b of await page.getByRole('button', { name: /Kamera|Galerie|Foto aufnehmen|Bilder wählen/ }).all()) {
    expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});
