import { expect, test, type Page } from '@playwright/test';
import { chooseInSheet, createRecipe, drawPng, openEditor, skipOnboarding } from './helpers';

/** Editor: every new photo goes through the crop sheet; pasting and "Zuschneiden" (decision 231). */

const photo = (page: Page) =>
  drawPng(page, { width: 640, height: 480, photos: [{ y: 0, h: 480, seed: 1 }] });

/** Fires a paste event with a drawn PNG on the page (as Ctrl+V / long-press "Einfügen" would). */
async function pasteImage(page: Page, png: Buffer) {
  await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], 'pasted.png', { type: 'image/png' }));
    const e = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(e);
  }, png.toString('base64'));
}

/** The src of a loaded image in `scope`. */
async function loadedSrc(scope: ReturnType<Page['locator']>) {
  const img = scope.locator('img').first();
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  return img.getAttribute('src');
}

async function newRecipe(page: Page) {
  await skipOnboarding(page);
  await createRecipe(page, {
    title: 'Fotoschnitt',
    ingredients: '1 Zwiebel\n200 g Reis',
    steps: 'Zwiebel würfeln.\n\nReis 15 Minuten kochen.',
  });
  await openEditor(page);
}

test('recipe photo: a picked file opens the crop sheet, the cut-out becomes the photo; "Zuschneiden" gives a new image', async ({
  page,
}) => {
  await newRecipe(page);
  const box = page.getByTestId('editor-recipe-photo');
  await expect(box.locator('img')).toHaveCount(0);

  await page.getByTestId('recipe-photo-file').setInputFiles({ name: 'dish.png', mimeType: 'image/png', buffer: await photo(page) });
  const sheet = page.getByRole('dialog', { name: 'Rezeptfoto zuschneiden' });
  await expect(sheet.getByTestId('crop-frame')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Ganzes Bild' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  await expect(sheet).toHaveCount(0);
  const first = await loadedSrc(box);

  // cut the existing photo again: no "Ganzes Bild", the result is a new image
  await page.getByRole('button', { name: 'Zuschneiden' }).click();
  const again = page.getByRole('dialog', { name: 'Rezeptfoto zuschneiden' });
  await expect(again.getByTestId('crop-frame')).toBeVisible();
  await expect(again.getByRole('button', { name: 'Ganzes Bild' })).toHaveCount(0);
  await again.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  await expect(again).toHaveCount(0);
  await expect.poll(() => loadedSrc(box)).not.toBe(first);

  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  await expect(page.locator('main img').first()).toBeVisible();
});

test('recipe photo: "Abbrechen" in the crop sheet keeps the recipe without photo', async ({ page }) => {
  await newRecipe(page);
  await page.getByTestId('recipe-photo-file').setInputFiles({ name: 'dish.png', mimeType: 'image/png', buffer: await photo(page) });
  const sheet = page.getByRole('dialog', { name: 'Rezeptfoto zuschneiden' });
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('editor-recipe-photo').locator('img')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zuschneiden' })).toHaveCount(0);
});

test('a pasted image goes to the recipe photo through the crop sheet', async ({ page }) => {
  await newRecipe(page);
  await pasteImage(page, await photo(page));
  const sheet = page.getByRole('dialog', { name: 'Rezeptfoto zuschneiden' });
  await expect(sheet.getByTestId('crop-frame')).toBeVisible();
  await sheet.getByRole('button', { name: 'Ganzes Bild' }).click();
  await expect(sheet).toHaveCount(0);
  await loadedSrc(page.getByTestId('editor-recipe-photo'));
});

test('step photo: pasted while the step is chosen, cropped, and cut again', async ({ page }) => {
  await newRecipe(page);
  await page.getByRole('button', { name: /Fotos zu den Schritten/ }).click();
  await page.getByRole('button', { name: 'Foto zu Schritt 2 hinzufügen' }).click();
  const source = page.getByRole('dialog', { name: 'Foto für Schritt 2' });
  await expect(source.getByRole('button', { name: 'Einfügen' })).toBeVisible();
  await pasteImage(page, await photo(page));
  await expect(source).toHaveCount(0);

  const sheet = page.getByRole('dialog', { name: 'Foto von Schritt 2 zuschneiden' });
  await expect(sheet.getByTestId('crop-frame')).toBeVisible();
  await sheet.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  await expect(sheet).toHaveCount(0);
  // the step got the photo, the recipe photo did not
  const row = page.getByRole('listitem').filter({ hasText: 'Reis 15 Minuten kochen.' });
  const first = await loadedSrc(row);
  await expect(page.getByTestId('editor-recipe-photo').locator('img')).toHaveCount(0);

  await page.getByRole('button', { name: 'Foto von Schritt 2 zuschneiden' }).click();
  const again = page.getByRole('dialog', { name: 'Foto von Schritt 2 zuschneiden' });
  await expect(again.getByTestId('crop-frame')).toBeVisible();
  await again.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  await expect(again).toHaveCount(0);
  await expect.poll(() => loadedSrc(row)).not.toBe(first);

  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  await expect(page.getByRole('listitem').filter({ hasText: 'Reis 15 Minuten kochen.' }).locator('img')).toBeVisible();
});

test('step photo from a file goes through the crop sheet', async ({ page }) => {
  await newRecipe(page);
  await page.getByRole('button', { name: /Fotos zu den Schritten/ }).click();
  await page.getByRole('button', { name: 'Foto zu Schritt 1 hinzufügen' }).click();
  await chooseInSheet(page, 'Foto für Schritt 1', await photo(page));
  const sheet = page.getByRole('dialog', { name: 'Foto von Schritt 1 zuschneiden' });
  await sheet.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  await expect(page.getByRole('button', { name: 'Foto von Schritt 1 entfernen' })).toBeVisible();
});
