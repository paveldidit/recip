import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('backup import shows one result in place, and nothing new is not an error (U27)', async ({ page }) => {
  await createRecipe(page, { title: 'Testsuppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await page.goto('./#/settings/backup');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportieren' }).click();
  const file = await (await download).path();
  const input = page.locator('input[type=file]');

  await input.setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
  await expect(page.getByRole('alert')).toHaveText('Diese Datei ist keine reciP-Sicherung.');

  await input.setInputFiles({ name: 'recip.json', mimeType: 'application/json', buffer: await readFile(file) });
  await expect(page.getByRole('status').filter({ hasText: 'Import fertig' })).toContainText('schon vorhanden');
  // The old error is gone.
  await expect(page.getByText('Diese Datei ist keine reciP-Sicherung.')).toHaveCount(0);
});

for (const granted of [false, true]) {
  test(`"Dauerhaft speichern" says what the browser answered (${granted ? 'yes' : 'no'}, U28)`, async ({ page }) => {
    await page.addInitScript((answer) => {
      // The app already asks once at start; the browser says no then, and `answer` to the button.
      let persisted = false;
      let calls = 0;
      Object.defineProperty(navigator.storage, 'persisted', { value: async () => persisted });
      Object.defineProperty(navigator.storage, 'persist', {
        value: async () => {
          calls += 1;
          persisted = calls > 1 && answer;
          return persisted;
        },
      });
    }, granted);
    await page.goto('./#/settings/storage');
    await expect(page.getByText('Wird der Speicher auf dem Handy sehr knapp', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Dauerhaft speichern' }).click();
    if (granted) {
      await expect(page.getByText('Der Browser löscht die Daten jetzt nicht mehr von selbst.', { exact: false })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Dauerhaft speichern' })).toHaveCount(0);
    } else {
      await expect(page.getByText('Der Browser hat das abgelehnt.', { exact: false })).toBeVisible();
      await expect(page.getByText('Wird der Speicher auf dem Handy sehr knapp', { exact: false })).toHaveCount(0);
    }
  });
}

test('developer page shows the structure of pasted page source, without its texts', async ({ page }) => {
  await page.goto('./#/settings');
  await expect(page.getByRole('link', { name: /Import-Dienst/ })).toBeVisible();
  // hidden from the list, reachable by its address
  await expect(page.getByRole('link', { name: /Entwickler/ })).toHaveCount(0);
  await page.goto('./#/settings/developer');
  await page
    .getByLabel('Oder Seitenquelltext einfügen')
    .fill('<script type="application/ld+json">{"@type":"Recipe","name":"Erfundene Suppe","recipeIngredient":["1 l Wasser"]}</script>');
  await page.getByRole('button', { name: 'Quelltext auswerten' }).click();
  const report = page.getByTestId('structure-report');
  await expect(report).toHaveValue(/recipeIngredient: array\(1\) of text/);
  await expect(report).not.toHaveValue(/Erfundene|Wasser/);
  await expect(page.getByRole('button', { name: 'Teilen oder kopieren' })).toBeVisible();
});

test('settings explain the home screen; without sync "Mehr" reminds of a backup until one is made (U40)', async ({ page }) => {
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { name: 'reciP auf den Home-Bildschirm legen' })).toBeVisible();

  await page.goto('./#/more');
  // no recipes yet: the line at the bottom is no reminder (decision 176)
  await expect(page.getByTestId('more-backup')).toContainText('Noch keine Sicherung');
  await expect(page.getByTestId('more-backup')).not.toHaveAttribute('data-due', 'true');
  await createRecipe(page, { title: 'Sicherungssuppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await page.goto('./#/more');
  await expect(page.getByText('Ohne Sync liegen die Rezepte nur auf diesem Handy.', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /Jetzt sichern/ }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Daten exportieren' }).click();
  await download;
  await page.goto('./#/more');
  await expect(page.getByRole('heading', { name: 'Mehr' })).toBeVisible();
  await expect(page.getByText('Ohne Sync liegen die Rezepte', { exact: false })).toHaveCount(0);
  await expect(page.getByTestId('more-backup')).toContainText('Zuletzt gesichert am');
});

test('"Datei teilen" shares a text file that can be imported again (decision 286)', async ({ page }) => {
  await page.addInitScript(() => {
    // Like Chrome on Android: canShare() says yes to anything, share() rejects .json.
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async ({ files }: { files: File[] }) => {
        const file = files[0]!;
        if (file.type !== 'text/plain' || !file.name.endsWith('.txt')) throw new DOMException('Permission denied', 'NotAllowedError');
        (window as unknown as { shared: unknown }).shared = { name: file.name, text: await file.text() };
      },
    });
  });
  await createRecipe(page, { title: 'Teilsuppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await page.goto('./#/settings/backup');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Daten exportieren' }).click();
  expect((await download).suggestedFilename()).toMatch(/^recip-backup-.*\.json$/);

  await page.getByRole('button', { name: 'Datei teilen' }).click();
  await expect(page.getByText('Sicherung geteilt.')).toBeVisible();
  const shared = await page.evaluate(() => (window as unknown as { shared: { name: string; text: string } }).shared);
  expect(shared.name).toMatch(/^recip-backup-\d{4}-\d{2}-\d{2}\.txt$/);

  const input = page.locator('input[type=file]');
  await expect(input).toHaveAttribute('accept', /\.json.*\.txt/);
  await input.setInputFiles({ name: shared.name, mimeType: 'text/plain', buffer: Buffer.from(shared.text) });
  await expect(page.getByRole('status').filter({ hasText: 'Import fertig' })).toContainText('schon vorhanden');
});
