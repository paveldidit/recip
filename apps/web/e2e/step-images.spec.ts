import { expect, test, type Page } from '@playwright/test';
import { chooseInSheet, createRecipe, drawPng, openEditor, skipOnboarding } from './helpers';

/** The photo shown with the current step in the cooking mode (decoded, not just present). */
async function expectCookPhoto(page: Page) {
  const button = page.getByRole('button', { name: 'Foto groß zeigen' });
  await expect(button).toBeVisible();
  const img = button.locator('img');
  await expect(img).toBeVisible();
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
}

test('a step photo added in the editor shows in the cooking mode and follows its step', async ({
  page,
}) => {
  await skipOnboarding(page);
  await createRecipe(page, {
    title: 'Fototest',
    ingredients: '1 Zwiebel\n200 g Reis',
    steps: 'Zwiebel würfeln.\n\nReis 15 Minuten kochen.\n\nAlles mischen.',
  });
  const photo = await drawPng(page, {
    width: 640,
    height: 480,
    photos: [{ y: 0, h: 480, seed: 1 }],
  });

  await openEditor(page);
  await page.getByRole('button', { name: /Fotos zu den Schritten/ }).click();
  await page.getByRole('button', { name: 'Foto zu Schritt 2 hinzufügen' }).click();
  await chooseInSheet(page, 'Foto für Schritt 2', photo);
  await page
    .getByRole('dialog', { name: 'Foto von Schritt 2 zuschneiden' })
    .getByRole('button', { name: 'Ganzes Bild' })
    .click();
  await expect(page.getByRole('button', { name: 'Foto von Schritt 2 entfernen' })).toBeVisible();

  // moving the step up in the text keeps the photo with it
  await page
    .getByRole('textbox', { name: 'Zubereitung' })
    .fill('Reis 15 Minuten kochen.\n\nZwiebel würfeln.\n\nAlles mischen.');
  await expect(page.getByRole('button', { name: 'Foto von Schritt 1 entfernen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Foto zu Schritt 2 hinzufügen' })).toBeVisible();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('heading', { name: 'Fototest', level: 1 })).toBeVisible();

  // recipe page: the photo sits with step 1
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Reis 15 Minuten kochen.' }).locator('img'),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page).toHaveURL(/\/cook/);
  await expectCookPhoto(page);
  // a tap shows the photo over the whole screen (decision 215)
  await page.getByRole('button', { name: 'Foto groß zeigen' }).click();
  const viewer = page.getByRole('dialog', { name: 'Foto von Schritt 1' });
  await expect(viewer.locator('img')).toBeVisible();
  await viewer.getByRole('button', { name: 'Foto schließen' }).click();
  await expect(viewer).toHaveCount(0);
  // step 2 has no photo
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText('Schritt 2 von 3')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Foto groß zeigen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expectCookPhoto(page);
});

test('photos inside screenshots are cut out, matched to the steps and shown while cooking', async ({
  page,
}) => {
  await skipOnboarding(page);
  await page.goto('./#/import/screenshot');
  const shot = await drawPng(page, {
    width: 1080,
    height: 2400,
    textRows: [120, 180, 980, 1040, 1100, 1900, 1960],
    photos: [
      { y: 300, h: 600, seed: 1 },
      { y: 1220, h: 600, seed: 2 },
    ],
  });
  await page
    .locator('input[type=file][multiple]')
    .setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: shot });
  await page.evaluate(() =>
    (window as unknown as { __recipFakeOcr: (p: string[][]) => void }).__recipFakeOcr([
      [
        'Ofenpaprika',
        'Zutaten',
        '2 Paprika',
        '1 EL Öl',
        'Zubereitung',
        '1. Die Paprika in Streifen schneiden.',
        '2. Mit Öl im Ofen 20 Minuten backen.',
      ],
    ]),
  );
  await page.getByRole('button', { name: 'Text erkennen' }).click();
  await expect(page.getByLabel('Titel')).toHaveValue('Ofenpaprika');

  const section = page.getByRole('region', { name: 'Fotos der Schritte' });
  await expect(section.locator('img')).toHaveCount(2);
  await expect(section.getByRole('combobox', { name: 'Schritt für Foto 1' })).toHaveValue('0');
  await expect(section.getByRole('combobox', { name: 'Schritt für Foto 2' })).toHaveValue('1');

  await page.getByRole('button', { name: 'Rezept anlegen' }).click();
  await page.waitForURL(/\/edit\?review=1/);
  await expect(page.getByRole('button', { name: /Fotos zu den Schritten.*\(2\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expectCookPhoto(page);
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText('Schritt 2 von 2')).toBeVisible();
  await expectCookPhoto(page);
});
