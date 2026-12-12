import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/**
 * Test images are drawn in the browser (no real photos in the repository):
 * a "food photo" is a colourful gradient with coarse blocks and noise.
 */
async function drawPng(
  page: Page,
  spec: {
    width: number;
    height: number;
    photos: { y: number; h: number; seed: number }[];
    textRows?: number[];
  },
): Promise<Buffer> {
  const b64 = await page.evaluate(async (s) => {
    const c = document.createElement('canvas');
    c.width = s.width;
    c.height = s.height;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, s.width, s.height);
    for (const y of s.textRows ?? []) {
      g.fillStyle = '#333333';
      for (let x = 48; x < s.width - 120; x += 22) if ((x / 22) % 7 !== 3) g.fillRect(x, y, 14, 34);
    }
    for (const p of s.photos) {
      const img = g.createImageData(s.width - 96, p.h);
      let r = p.seed;
      for (let y = 0; y < p.h; y++) {
        for (let x = 0; x < img.width; x++) {
          r = (r * 1103515245 + 12345) % 2147483648;
          const n = (r / 2147483648) * 50;
          const block =
            (Math.floor(x / (60 + p.seed * 25)) + Math.floor(y / (50 + p.seed * 20))) % 2 ? 70 : 0;
          const i = (y * img.width + x) * 4;
          img.data[i] = (110 + (x / img.width) * 80 + block + n) % 256;
          img.data[i + 1] = (60 + (y / p.h) * 90 + block + n) % 256;
          img.data[i + 2] = (40 + n) % 256;
          img.data[i + 3] = 255;
        }
      }
      g.putImageData(img, 48, p.y);
    }
    const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let out = '';
    for (const x of bytes) out += String.fromCharCode(x);
    return btoa(out);
  }, spec);
  return Buffer.from(b64, 'base64');
}

/** The photo shown with the current step in the cooking mode (decoded, not just present). */
async function expectCookPhoto(page: Page) {
  const button = page.getByRole('button', { name: 'Foto ganz zeigen' });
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

  await page.getByRole('button', { name: 'Weitere Aktionen' }).click();
  await page.getByRole('link', { name: 'Bearbeiten' }).click();
  await page.getByRole('button', { name: /Fotos zu den Schritten/ }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Foto zu Schritt 2 hinzufügen' }).click();
  await (await chooser).setFiles({ name: 'step.png', mimeType: 'image/png', buffer: photo });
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
  await page.getByRole('button', { name: 'Foto ganz zeigen' }).click();
  await expect(page.getByRole('button', { name: 'Foto verkleinern' })).toBeVisible();
  // step 2 has no photo
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText('Schritt 2 von 3')).toBeVisible();
  await expect(page.getByRole('button', { name: /Foto (ganz zeigen|verkleinern)/ })).toHaveCount(0);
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
