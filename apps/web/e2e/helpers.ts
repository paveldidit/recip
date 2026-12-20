import { expect, type Page } from '@playwright/test';

/** Skip the first-start onboarding (escape hatch used only by tests). */
export async function skipOnboarding(page: Page) {
  await page.addInitScript(() => localStorage.setItem('recip:skipOnboarding', '1'));
}

/** Creates a recipe through the manual form and returns to its detail page. */
export async function createRecipe(page: Page, opts: { title: string; ingredients: string; steps: string; servings?: number }) {
  // through the header button: a manual hash change to #/recipes/new (POP) leaves "Speichern" disabled
  await page.goto('./#/');
  await page.locator('main header').first().getByRole('button', { name: 'Rezept erstellen' }).click();
  await page.getByLabel('Titel').fill(opts.title);
  if (opts.servings) await page.getByLabel('Portionen', { exact: true }).fill(String(opts.servings));
  await (await ingredientsTextbox(page)).fill(opts.ingredients);
  await page.getByRole('textbox', { name: 'Zubereitung' }).fill(opts.steps);
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
}

/**
 * The ingredient text field of the editor. The editor shows a list by default (decision 229); this
 * switches to "Als Text bearbeiten" first when needed (the device remembers the choice).
 */
export async function ingredientsTextbox(page: Page) {
  const toText = page.getByRole('button', { name: 'Als Text bearbeiten' });
  await expect(toText.or(page.getByRole('button', { name: 'Als Liste bearbeiten' }))).toBeVisible();
  if (await toText.isVisible()) await toText.click();
  return page.getByRole('textbox', { name: 'Zutaten' });
}

/** The ingredient list of the editor (decision 229); switches back from the text view when needed. */
export async function ingredientsList(page: Page) {
  const toList = page.getByRole('button', { name: 'Als Liste bearbeiten' });
  await expect(toList.or(page.getByRole('button', { name: 'Als Text bearbeiten' }))).toBeVisible();
  if (await toList.isVisible()) await toList.click();
  await expect(page.getByRole('button', { name: 'Zutat hinzufügen' })).toBeVisible();
  return page.getByTestId('ingredient-rows');
}

/** Opens the editor from a recipe's detail page through the visible "Bearbeiten" button (U34). */
export async function openEditor(page: Page) {
  await page.locator('main').getByRole('link', { name: 'Bearbeiten' }).first().click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit$/);
}

/** Sets up the import service at `https://worker.test` (its answers are faked with `page.route`). */
export async function configureWorker(page: Page) {
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.getByText('Import-Dienst gespeichert.').waitFor();
}

/**
 * Test images are drawn in the browser (no real photos in the repository):
 * a "food photo" is a colourful gradient with coarse blocks and noise.
 */
export async function drawPng(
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

/** Adds a drawn photo to step `n` (1-based) in the editor of the open recipe and saves. */
export async function addStepPhoto(page: Page, n: number, photo: Buffer) {
  await openEditor(page);
  await page.getByRole('button', { name: /Fotos zu den Schritten/ }).click();
  await page.getByRole('button', { name: `Foto zu Schritt ${n} hinzufügen` }).click();
  await chooseInSheet(page, `Foto für Schritt ${n}`, photo);
  // the crop sheet (decision 231): keep the whole image
  await page.getByRole('dialog', { name: `Foto von Schritt ${n} zuschneiden` }).getByRole('button', { name: 'Ganzes Bild' }).click();
  await expect(page.getByRole('button', { name: `Foto von Schritt ${n} entfernen` })).toBeVisible();
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
}

/** Picks a drawn image through "Aus Galerie" in the photo source sheet `title` of the editor. */
export async function chooseInSheet(page: Page, title: string, photo: Buffer) {
  const sheet = page.getByRole('dialog', { name: title });
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Aus Galerie' }).click();
  await (await chooser).setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photo });
}

/** Opens the shopping list and types the given entries one by one. */
export async function addShoppingItems(page: Page, items: string[]) {
  await page.goto('./#/shopping');
  const input = page.getByLabel('Artikel hinzufügen');
  for (const x of items) {
    await input.fill(x);
    await input.press('Enter');
  }
  await expect(page.getByRole('checkbox')).toHaveCount(items.length);
}
