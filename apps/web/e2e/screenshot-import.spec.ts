import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './helpers';

/** A tall, screenshot-like PNG (photo area on top, white text area below), made in the browser. */
async function screenshotPng(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 2400;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c87533';
    g.fillRect(0, 0, 1080, 800);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 800, 1080, 1600);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (const x of bytes) s += String.fromCharCode(x);
    return btoa(s);
  });
  return Buffer.from(b64, 'base64');
}

/** Vertical finger swipe via raw touch events (Chromium applies touch-action like on a phone). Positive = finger moves down. */
async function swipe(page: Page, x: number, y: number, yDistance: number) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 12;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (yDistance * i) / steps }] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Waits until a fling after a swipe has stopped. */
async function settle(page: Page) {
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const y = await page.evaluate(() => window.scrollY);
    if (y === last) return;
    last = y;
    await page.waitForTimeout(100);
  }
}

/**
 * Taps the crop image in its upper middle and checks that a frame appears.
 * `locator.tap` (not a raw touchscreen tap at measured coordinates) waits until the image is
 * stable and that point really hits it; a CI run once tapped without placing a frame.
 */
async function tapCropArea(page: Page) {
  const area = page.getByTestId('crop-area');
  const b = (await area.boundingBox())!;
  await area.tap({ position: { x: b.width / 2, y: Math.min(250, b.height / 4) } });
  await expect(page.getByTestId('crop-frame')).toBeVisible();
}

async function toAssignStep(page: Page) {
  await skipOnboarding(page);
  await page.goto('./#/import/screenshot');
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await screenshotPng(page) });
  await page.evaluate(() =>
    (window as unknown as { __recipFakeOcr: (p: string[][]) => void }).__recipFakeOcr([
      ['Gemüsepfanne', 'Zutaten für 2 Portionen', '1/, Zucchini', '200 g Reis', 'Zubereitung', '1. Die Zucchini in Stücke schneiden und braten.'],
    ]),
  );
  await page.getByRole('button', { name: 'Text erkennen' }).click();
  await expect(page.getByLabel('Titel')).toHaveValue('Gemüsepfanne');
}

test('swiping on the crop image scrolls the page, the frame is applied explicitly and saved with the recipe', async ({ page }) => {
  await toAssignStep(page);
  const area = page.getByTestId('crop-area');
  await expect(page.getByText('Kein Rezeptbild übernommen.')).toBeVisible();

  // scroll down so the image fills the screen, then swipe down on it: the page must scroll back up
  await area.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 400));
  const before = await page.evaluate(() => window.scrollY);
  const box = (await area.boundingBox())!;
  const vw = page.viewportSize()!;
  const x = box.x + box.width / 2;
  const y = Math.min(vw.height - 120, Math.max(120, box.y + box.height / 2));
  await swipe(page, x, y, 250);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(before - 100);

  // tap places a frame, but nothing is applied yet
  await tapCropArea(page);
  await expect(page.getByText('Der Rahmen ist gesetzt, aber noch nicht übernommen.')).toBeVisible();
  await expect(page.getByText('Kein Rezeptbild übernommen.')).toBeVisible();

  // swiping below the frame still scrolls the page, swiping on the frame moves the frame instead
  const f1 = (await page.getByTestId('crop-frame').boundingBox())!;
  await page.evaluate((top) => window.scrollBy(0, top - 80), f1.y);
  const atFrame = await page.evaluate(() => window.scrollY);
  const f2 = (await page.getByTestId('crop-frame').boundingBox())!;
  await swipe(page, x, Math.min(vw.height - 60, f2.y + f2.height + 120), -200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(atFrame + 50);
  await settle(page);
  await page.getByTestId('crop-frame').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await settle(page);
  const f3 = (await page.getByTestId('crop-frame').boundingBox())!;
  const scrollBeforeDrag = await page.evaluate(() => window.scrollY);
  await swipe(page, f3.x + f3.width / 2, f3.y + f3.height / 2, 60);
  await settle(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeDrag);
  await expect.poll(async () => (await page.getByTestId('crop-frame').boundingBox())!.y).toBeGreaterThan(f3.y + 30);

  // apply → preview with "Ändern" and "Entfernen", the "no photo" text is gone
  await page.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  const applied = page.getByTestId('crop-applied');
  await expect(applied).toBeVisible();
  await expect(applied.getByRole('img', { name: 'Übernommenes Rezeptbild' })).toBeVisible();
  await expect(applied.getByRole('button', { name: 'Ändern' })).toBeVisible();
  await expect(applied.getByRole('button', { name: 'Entfernen' })).toBeVisible();
  await expect(page.getByText('Kein Rezeptbild übernommen.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ausschnitt übernehmen' })).toHaveCount(0);

  // guessed amount is flagged in the assignment
  await expect(page.getByText('Menge prüfen')).toBeVisible();

  await page.getByRole('button', { name: 'Rezept anlegen' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1/);
  // the recipe has the photo (the editor offers to remove it)
  await expect(page.getByRole('button', { name: 'Foto entfernen' })).toBeVisible();
  // the guessed amount is still marked in the editor preview
  await expect(page.getByText('Menge geraten').first()).toBeVisible();
});

test('a placed but not applied frame is not lost when creating the recipe', async ({ page }) => {
  await toAssignStep(page);
  await tapCropArea(page);
  await page.getByRole('button', { name: 'Rezept anlegen' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1/);
  await expect(page.getByRole('button', { name: 'Foto entfernen' })).toBeVisible();
});

test('removing the applied photo creates the recipe without one', async ({ page }) => {
  await toAssignStep(page);
  await tapCropArea(page);
  await page.getByRole('button', { name: 'Ausschnitt übernehmen' }).click();
  await page.getByTestId('crop-applied').getByRole('button', { name: 'Entfernen' }).click();
  await expect(page.getByText('Kein Rezeptbild übernommen.')).toBeVisible();
  await expect(page.getByTestId('crop-frame')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rezept anlegen' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1/);
  await expect(page.getByRole('button', { name: 'Foto entfernen' })).toHaveCount(0);
});

test('single and batch import offer a camera button that opens the back camera', async ({ page }) => {
  await skipOnboarding(page);
  for (const path of ['./#/import/screenshot', './#/import/screenshots-batch']) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Foto aufnehmen' })).toBeVisible();
    const cam = page.getByTestId('camera-input');
    await expect(cam).toHaveAttribute('capture', 'environment');
    await expect(cam).toHaveAttribute('accept', 'image/*');
    // a taken photo is added like a picked image
    await cam.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: await screenshotPng(page) });
    await expect(page.getByText(/Bild 1|1 Bild/).first()).toBeVisible();
  }
});

test('the progress of the text recognition is a status region whose "Abbrechen" works while loading', async ({ page }) => {
  await skipOnboarding(page);
  // the OCR engine download never answers: the recognition stays in progress
  await page.route(/tesseract|jsdelivr|unpkg|traineddata/, () => undefined);
  await page.goto('./#/import/screenshot');
  await page.locator('input[type=file]:not([capture])').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await screenshotPng(page) });
  await page.getByRole('button', { name: 'Text erkennen' }).click();
  const status = page.getByRole('status').filter({ hasText: 'Text wird erkannt' });
  await expect(status).toBeVisible();
  // the cancel button sits inside the region and stays usable
  await expect(status.getByRole('button', { name: 'Abbrechen' })).toBeEnabled();
  // cancelling works at once, although the engine is still loading (decision 241): back to the picked image, no error
  await status.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(status).toBeHidden();
  await expect(page.getByRole('button', { name: 'Text erkennen' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
