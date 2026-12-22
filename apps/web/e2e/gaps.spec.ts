import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

/** Self-written test recipes with gaps, through the backup import (F57, decision 258). */
async function seedGaps(page: Page) {
  const at = '2026-12-01T10:00:00.000Z';
  const base = { language: 'de', servings: 2, steps: ['Alles mischen.'], tags: [], temperature: 'cold', createdAt: at, updatedAt: at, updatedBy: 'e2e' };
  const records = [
    // diet, cuisine, meal type, photo, ingredients missing
    { ...base, id: 'r1', title: 'Bohnensalat', diet: 'vegan', dietUnsure: true, ingredients: [{ raw: '200 g Blubberkraut', name: 'Blubberkraut', amount: 200, unit: 'g' }] },
    // only the photo is missing
    { ...base, id: 'r2', title: 'Apfelkuchen', diet: 'vegan', cuisine: 'german', mealType: ['baking'], ingredients: [] },
    // under "Neu importiert": does not count
    { ...base, id: 'r3', title: 'Importierte Suppe', diet: 'vegan', inbox: true, ingredients: [] },
  ];
  const backup = { format: 'recip-backup', version: 1, exportedAt: at, collections: { recipes: { schemaVersion: 1, records } } };
  await page.goto('./#/settings/backup');
  await page.locator('input[type=file]').setInputFiles({ name: 'recip.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByRole('status').filter({ hasText: 'Import fertig' })).toBeVisible();
}

const rows = (page: Page) => page.locator('li[data-open] [data-testid="gap-row"]');
const row = (page: Page, title: string) => rows(page).filter({ hasText: title });

test('"Angaben ergänzen": fill in, "Fehlt nichts", undo, badge under "Mehr" and the empty page (decision 258)', async ({ page }) => {
  await seedGaps(page);
  await page.goto('./#/more');
  const card = page.getByRole('link', { name: /Angaben ergänzen/ });
  await expect(card.getByTestId('more-badge')).toHaveText(/^2/);
  await expect(card).toHaveAccessibleName(/Bei 2 Rezepten fehlt etwas/);
  await card.click();
  await expect(page).toHaveURL(/#\/gaps$/);

  // most gaps first, the imported recipe is not there
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText('Bohnensalat');
  await expect(page.getByText('Importierte Suppe')).toHaveCount(0);
  const filter = page.getByTestId('gaps-filter');
  await expect(filter.getByRole('button')).toHaveText(['Alle', 'Ernährung (1)', 'Landesküche (1)', 'Gerichtart (1)', 'Foto (2)', 'Zutaten (1)']);

  // cuisine: one tap saves and closes, "Rückgängig" brings the gap back
  await row(page, 'Bohnensalat').getByRole('button', { name: 'Küche fehlt' }).click();
  const sheet = page.getByRole('dialog', { name: 'Bohnensalat' });
  await sheet.getByRole('button', { name: 'Italienisch' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Landesküche gespeichert.')).toBeVisible();
  await expect(row(page, 'Bohnensalat').getByRole('button', { name: 'Küche fehlt' })).toHaveCount(0);
  await expect(filter.getByRole('button', { name: /Landesküche/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(row(page, 'Bohnensalat').getByRole('button', { name: 'Küche fehlt' })).toBeVisible();

  // "Fehlt nichts" for the only gap of a recipe: the row folds away, the badge goes down
  await row(page, 'Apfelkuchen').getByRole('button', { name: 'Foto fehlt' }).click();
  const photo = page.getByRole('dialog', { name: 'Apfelkuchen' });
  await expect(photo.getByRole('button', { name: 'Im Editor öffnen' })).toBeVisible();
  await photo.getByRole('button', { name: 'Fehlt nichts' }).click();
  await expect(page.getByText('„Foto“ abgehakt.')).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await expect(filter.getByRole('button', { name: 'Foto (1)' })).toBeVisible();

  // diet: the sheet names the unknown ingredient; with the chip "Ernährung" the list becomes empty
  await filter.getByRole('button', { name: 'Ernährung (1)' }).click();
  await expect(page).toHaveURL(/gap=diet/);
  await row(page, 'Bohnensalat').getByRole('button', { name: 'Ernährung prüfen' }).click();
  await expect(sheet.getByText('Unbekannt sind: Blubberkraut.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Vegan' }).click();
  await expect(page.getByText('Bei keinem Rezept fehlt das noch.')).toBeVisible();
  await filter.getByRole('button', { name: 'Alle' }).click();

  // the editor opens at the ingredients; back without a change returns to the list
  await row(page, 'Bohnensalat').getByRole('button', { name: 'Zutaten zuordnen' }).click();
  await expect(sheet).toContainText('Blubberkraut');
  await sheet.getByRole('button', { name: 'Im Editor öffnen' }).click();
  await expect(page).toHaveURL(/#\/recipes\/r1\/edit\?focus=ingredients$/);
  await expect(page.locator('#editor-section-ingredients')).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/#\/gaps$/);
  // after saving in the editor the list is shown again (leave guard, decision 249)
  await row(page, 'Bohnensalat').getByRole('button', { name: 'Foto fehlt' }).click();
  await sheet.getByRole('button', { name: 'Im Editor öffnen' }).click();
  await expect(page).toHaveURL(/focus=image$/);
  await page.getByLabel('Beschreibung').fill('Schnell gemacht.');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page).toHaveURL(/#\/gaps$/);
  await expect(row(page, 'Bohnensalat').getByRole('button', { name: 'Foto fehlt' })).toBeVisible();

  // meal type: several, saved with "Fertig"; then the rest with "Fehlt nichts"
  await row(page, 'Bohnensalat').getByRole('button', { name: 'Gerichtart fehlt' }).click();
  await sheet.getByRole('button', { name: 'Salat' }).click();
  await sheet.getByRole('button', { name: 'Beilage' }).click();
  await sheet.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByText('Gerichtart gespeichert.')).toBeVisible();
  for (const chip of ['Küche fehlt', 'Foto fehlt', 'Zutaten zuordnen']) {
    await row(page, 'Bohnensalat').getByRole('button', { name: chip }).click();
    await sheet.getByRole('button', { name: 'Fehlt nichts' }).click();
    await expect(sheet).toBeHidden();
  }
  await expect(page.getByText('Alle Rezepte sind vollständig.')).toBeVisible();
  await expect(rows(page)).toHaveCount(0);

  await page.goto('./#/more');
  await expect(page.getByRole('link', { name: /Angaben ergänzen/ }).getByTestId('more-badge')).toHaveCount(0);
  // the recipe kept its order under "Zuletzt hinzugefügt" data and its meal types
  await page.goto('./#/recipes/r1/edit');
  await expect(page.getByRole('button', { name: 'Salat', pressed: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Beilage', pressed: true })).toBeVisible();
});

/** "Mehr" with five cards fits without scrolling (decisions 174–176, 258). */
for (const s of [
  { name: 'Pixel 9 (412 × 800)', width: 412, height: 800 },
  { name: 'iPhone (390 × 775, installed app without the safe areas)', width: 390, height: 775 },
]) {
  test(`"Mehr" on ${s.name}: all cards and the backup line sit above the bottom bar`, async ({ page }) => {
    await seedGaps(page);
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto('./#/more');
    await expect(page.getByRole('link', { name: /Angaben ergänzen/ }).getByTestId('more-badge')).toBeVisible();
    const barTop = await page.getByRole('navigation', { name: 'Hauptnavigation' }).evaluate((el) => el.getBoundingClientRect().top);
    const bottoms = await page.locator('main a').evaluateAll((links) => links.map((a) => a.getBoundingClientRect().bottom));
    for (const b of bottoms) expect(b).toBeLessThanOrEqual(barTop);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    for (const name of ['Sammlungen', 'Rezept importieren', 'Neu importiert', 'Angaben ergänzen', 'Zuletzt gelöscht', 'Einstellungen', 'Hilfe']) {
      expect((await page.getByRole('link', { name: new RegExp(`^${name}`) }).last().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
}
