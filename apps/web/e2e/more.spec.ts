import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

/** Two recipes (one of them waiting under "Neu importiert") and one collection, through the backup import. */
async function seedLibrary(page: Page) {
  const at = '2026-12-01T10:00:00.000Z';
  const rec = (id: string, title: string, inbox?: boolean) => ({ id, title, ingredients: [], steps: [], servings: 2, updatedAt: at, updatedBy: 'e2e', ...(inbox ? { inbox: true } : {}) });
  const backup = {
    format: 'recip-backup',
    version: 1,
    exportedAt: at,
    collections: {
      recipes: { schemaVersion: 1, records: [rec('r1', 'Linsensuppe'), rec('r2', 'Importierter Auflauf', true)] },
      collections: { schemaVersion: 1, records: [{ id: 'c1', name: 'Winter', updatedAt: at, updatedBy: 'e2e' }] },
    },
  };
  await page.goto('./#/settings/backup');
  await page.locator('input[type=file]').setInputFiles({ name: 'recip.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByRole('status').filter({ hasText: 'Import fertig' })).toBeVisible();
}

test('"Mehr" shows the numbers, a badge for one imported recipe and the backup link at the bottom (decisions 174–176)', async ({ page }) => {
  await seedLibrary(page);
  await page.goto('./#/more');
  await expect(page.getByRole('heading', { name: 'Mehr' })).toBeVisible();

  await expect(page.getByTestId('more-stat-recipes')).toHaveAccessibleName('Rezepte: 1');
  await expect(page.getByTestId('more-stat-collections')).toHaveAccessibleName('Sammlungen: 1');
  await expect(page.getByTestId('more-stat-inbox')).toHaveAccessibleName('zu prüfen: 1');

  const inbox = page.getByRole('link', { name: /Neu importiert/ });
  await expect(inbox.getByTestId('more-badge')).toHaveText(/^1/);
  await expect(inbox).toHaveAccessibleName(/1 Rezept zu prüfen/);
  // the other badge is "Angaben ergänzen" (decision 258)
  await expect(page.getByTestId('more-badge')).toHaveCount(2);

  // without sync and without a backup the line at the bottom is a reminder, below Settings and Help
  const backup = page.getByTestId('more-backup');
  await expect(backup).toHaveAttribute('data-due', 'true');
  await expect(backup).toContainText('Noch keine Sicherung');
  const help = await page.getByRole('link', { name: 'Hilfe' }).boundingBox();
  const line = await backup.boundingBox();
  expect(line!.y).toBeGreaterThan(help!.y + help!.height);
  // the half cards stand side by side
  const settings = await page.getByRole('link', { name: 'Einstellungen' }).boundingBox();
  expect(Math.abs(settings!.y - help!.y)).toBeLessThan(2);

  await page.getByTestId('more-stat-inbox').click();
  await expect(page).toHaveURL(/#\/import\/inbox$/);

  await page.goto('./#/more');
  await backup.click();
  await expect(page).toHaveURL(/#\/settings\/backup$/);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Daten exportieren' }).click();
  await download;
  await page.goto('./#/more');
  await expect(page.getByTestId('more-backup')).not.toHaveAttribute('data-due', 'true');
  await expect(page.getByTestId('more-backup')).toContainText(/Zuletzt gesichert am \d+\.\d+\.\d{4}/);
});

/** A small photo made in the browser (no image files in the repository). */
async function photo(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 300;
    const g = c.getContext('2d')!;
    g.fillStyle = '#3a7';
    g.fillRect(0, 0, 400, 300);
    g.fillStyle = '#fc4';
    g.beginPath();
    g.arc(200, 150, 90, 0, Math.PI * 2);
    g.fill();
    return c.toDataURL('image/png').split(',')[1]!;
  });
  return Buffer.from(data, 'base64');
}

test('a profile picture stays on this phone, shows on "Mehr" and in the greeting, and can be removed (decision 172)', async ({ page }) => {
  await page.goto('./#/settings/profile');
  await page.getByLabel('Person 1').fill('Anna');
  await page.getByLabel('Person 2').fill('Ben');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('radio', { name: 'Anna' }).click();
  await expect(page.getByText('Das Bild bleibt auf diesem Handy und wird nicht synchronisiert.')).toBeVisible();

  const anna = page.locator('[data-testid^="profile-picture-"]').filter({ hasText: 'Anna' }).first();
  await anna.locator('input[type=file]:not([capture])').setInputFiles({ name: 'anna.png', mimeType: 'image/png', buffer: await photo(page) });
  const sheet = page.getByRole('dialog', { name: 'Profilbild von Anna' });
  await expect(sheet.getByTestId('crop-frame')).toBeVisible();
  await sheet.getByRole('button', { name: 'Bild übernehmen' }).click();
  await expect(page.getByText('Profilbild gespeichert.')).toBeVisible();
  await expect(anna.getByTestId('avatar')).toHaveAttribute('data-has-image', 'true');

  await page.goto('./#/more');
  const header = page.getByTestId('more-profile');
  await expect(header).toHaveAccessibleName('Profil von Anna');
  await expect(header.getByTestId('avatar')).toHaveAttribute('data-has-image', 'true');
  await page.goto('./#/');
  await expect(page.getByTestId('home-greeting').getByTestId('avatar')).toHaveAttribute('data-has-image', 'true');

  await page.reload();
  await expect(page.getByTestId('home-greeting').getByTestId('avatar')).toHaveAttribute('data-has-image', 'true');

  await page.goto('./#/more');
  await page.getByTestId('more-profile').click();
  await expect(page).toHaveURL(/#\/settings\/profile$/);
  await anna.getByRole('button', { name: 'Bild von Anna entfernen' }).click();
  await expect(page.getByText('Profilbild entfernt.')).toBeVisible();
  await expect(anna.getByTestId('avatar')).toHaveAttribute('data-has-image', 'false');
  await page.goto('./#/more');
  await expect(page.getByTestId('more-profile').getByTestId('avatar')).toHaveAttribute('data-has-image', 'false');
});
