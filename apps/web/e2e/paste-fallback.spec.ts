import { expect, test, type Page } from '@playwright/test';
import { createRecipe, drawPng, openEditor, skipOnboarding } from './helpers';

/**
 * "Einfügen" when the clipboard gives no image (iPhone, decision 245): the reason and the types found
 * are shown, and a paste into the field below reaches the crop sheet (editor) or the import.
 */

/** The clipboard holds only text, as on the iPhone when an image is offered in a way the page cannot read. */
async function textOnlyClipboard(page: Page) {
  await page.addInitScript(() => {
    const read = async () => [new ClipboardItem({ 'text/plain': new Blob(['hallo'], { type: 'text/plain' }) })];
    Object.defineProperty(navigator.clipboard, 'read', { value: read, configurable: true });
  });
}

/** Fires a paste event on the fallback field, with an image file or with text only. */
async function pasteIntoField(page: Page, payload: { png?: Buffer; text?: string }) {
  await page.getByTestId('paste-field').evaluate(
    (el, { b64, text }) => {
      const data = new DataTransfer();
      if (b64) {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        data.items.add(new File([bytes], 'pasted.png', { type: 'image/png' }));
      }
      if (text) data.setData('text/plain', text);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    },
    { b64: payload.png?.toString('base64'), text: payload.text },
  );
}

const photo = (page: Page) => drawPng(page, { width: 640, height: 480, photos: [{ y: 0, h: 480, seed: 2 }] });

test('editor: no image on the clipboard shows the types found and a field; a paste there opens the crop sheet', async ({ page }) => {
  await textOnlyClipboard(page);
  await skipOnboarding(page);
  await createRecipe(page, { title: 'Einfügefeld', ingredients: '1 Zwiebel', steps: 'Zwiebel würfeln.' });
  await openEditor(page);

  await page.getByRole('button', { name: 'Einfügen', exact: true }).click();
  const box = page.getByTestId('paste-fallback');
  await expect(box.getByText('In der Zwischenablage ist kein Bild.')).toBeVisible();
  await expect(box.getByTestId('paste-detail')).toHaveText('Gefunden: text/plain');
  const field = box.getByRole('textbox', { name: 'Hier lange drücken und „Einfügen“ wählen' });
  await expect(field).toBeVisible();
  expect((await field.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  // text pasted into the field stays out of the form
  await pasteIntoField(page, { text: 'nur Text' });
  await expect(field).toHaveText('');
  await expect(box.getByTestId('paste-detail')).toHaveText('Gefunden: text/plain');

  await pasteIntoField(page, { png: await photo(page) });
  const sheet = page.getByRole('dialog', { name: 'Rezeptfoto zuschneiden' });
  await expect(sheet.getByTestId('crop-frame')).toBeVisible();
  await expect(box).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Ganzes Bild' }).click();
  await expect(page.getByTestId('editor-recipe-photo').locator('img')).toBeVisible();
});

test('screenshot import: the field takes the pasted screenshot; the close button hides it', async ({ page }) => {
  await textOnlyClipboard(page);
  await skipOnboarding(page);
  await page.goto('./#/import/screenshot');

  await page.getByRole('button', { name: 'Aus Zwischenablage einfügen' }).click();
  await expect(page.getByTestId('paste-detail')).toHaveText('Gefunden: text/plain');
  await page.getByRole('button', { name: 'Einfügen-Feld schließen' }).click();
  await expect(page.getByTestId('paste-fallback')).toHaveCount(0);

  await page.getByRole('button', { name: 'Aus Zwischenablage einfügen' }).click();
  await pasteIntoField(page, { png: await photo(page) });
  await expect(page.getByTestId('paste-fallback')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Text erkennen' })).toBeVisible();
  await expect(page.locator('main li img')).toHaveCount(1);
});
