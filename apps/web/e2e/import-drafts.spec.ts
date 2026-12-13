import { expect, test, type Page } from '@playwright/test';
import { configureWorker, skipOnboarding } from './helpers';

/** Started imports stay on the phone, the bar sits at the bottom, leaving asks first (decisions 184–188). */

const WORKER = 'https://worker.test/';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

async function smallPng(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 120;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 60, 120);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  return Buffer.from(b64, 'base64');
}

/** The stored step of the draft of `kind` ('pick' / 'recognize'), or null without a draft. */
function draftStep(page: Page, kind: 'url' | 'screenshots') {
  return page.evaluate(
    (k) =>
      new Promise<string | null>((resolve) => {
        const req = indexedDB.open('recip');
        req.onsuccess = () => {
          const dbh = req.result;
          if (!dbh.objectStoreNames.contains('importDrafts')) return resolve(null);
          const get = dbh.transaction('importDrafts').objectStore('importDrafts').get(k);
          get.onsuccess = () => {
            resolve((get.result as { step?: string } | undefined)?.step ?? null);
            dbh.close();
          };
          get.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      }),
    kind,
  );
}

const draftStored = async (page: Page, kind: 'url' | 'screenshots') => (await draftStep(page, kind)) !== null;

/** Leaves the app and opens it again on `hash` (a full load, like closing and reopening the app). */
async function reopen(page: Page, hash: string) {
  await page.goto(`./?home=${Date.now()}#/`);
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await page.goto(`./#${hash}`);
}

test('link plus screenshot: bar at the bottom, kept on the phone, back asks first', async ({ page }) => {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    return route.fulfill({ status: 404 });
  });
  await configureWorker(page);

  // a full load: history entries made by a bare hash change can't be blocked by the router (on the phone all come from it)
  await page.goto('./?start=1#/import');
  await page.getByRole('link', { name: /Per Link/ }).click();
  await page.getByLabel('Link zum Rezept').fill('https://example.org/erfundene-suppe');
  await page.getByRole('button', { name: 'Screenshots hinzufügen' }).click();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await smallPng(page) });
  await expect(page.getByText('Bild 1')).toBeVisible();

  // the button is at the bottom of the screen, the navigation is gone
  const bar = page.getByRole('button', { name: 'Link und 1 Screenshot importieren' });
  await expect(bar).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Importieren', exact: true })).toBeVisible();

  // the phone's back button asks; closing the question stays on the page
  await expect.poll(() => draftStored(page, 'url')).toBe(true);
  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Import verwerfen?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Import verwerfen?' })).toHaveCount(0);
  await expect(page).toHaveURL(/#\/import\/url/);
  await expect(page.getByText('Bild 1')).toBeVisible();

  // away and back: link and picture are there again
  await reopen(page, '/import/url');
  await expect(page.getByText('Angefangener Import')).toBeVisible();
  await expect(page.getByLabel('Link zum Rezept')).toHaveValue('https://example.org/erfundene-suppe');
  await expect(page.getByText('Bild 1')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toHaveCount(0);

  // back arrow → "Behalten" leaves and keeps the draft
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page.getByRole('dialog', { name: 'Import verwerfen?' })).toBeVisible();
  await page.getByRole('button', { name: 'Behalten' }).click();
  await expect(page).toHaveURL(/#\/import$/);
  await page.getByRole('link', { name: /Per Link/ }).click();
  await expect(page.getByText('Bild 1')).toBeVisible();

  // back arrow → "Verwerfen" removes it
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByRole('dialog', { name: 'Import verwerfen?' }).getByRole('button', { name: 'Verwerfen' }).click();
  await expect(page).toHaveURL(/#\/import$/);
  await expect.poll(() => draftStored(page, 'url')).toBe(false);
  await page.getByRole('link', { name: /Per Link/ }).click();
  await expect(page.getByLabel('Link zum Rezept')).toHaveValue('');
  await expect(page.getByText('Angefangener Import')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
});

test('screenshot import: bar at the bottom, kept on the phone, recognition starts again, back asks first', async ({ page }) => {
  // no OCR engine download → a restarted recognition fails visibly
  await page.route(/tesseract|jsdelivr|unpkg|traineddata/, (route) => route.abort());
  await page.goto('./#/import/screenshot');
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await smallPng(page) });
  await expect(page.getByText('Bild 1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Text erkennen' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toHaveCount(0);
  await expect.poll(() => draftStored(page, 'screenshots')).toBe(true);

  await reopen(page, '/import/screenshot');
  await expect(page.getByText('Angefangener Import')).toBeVisible();
  await expect(page.getByText('Bild 1')).toBeVisible();

  // in the assignment when leaving: the recognition starts again on return
  await page.evaluate(() => (window as unknown as { __recipFakeOcr: (p: string[][]) => void }).__recipFakeOcr([['Erfundene Pfanne', '200 g Reis', '1. Den Reis kochen.']]));
  await page.getByRole('button', { name: 'Text erkennen' }).click();
  await expect(page.getByLabel('Titel')).toHaveValue('Erfundene Pfanne');
  await expect(page.getByText('Zeilen zuordnen')).toBeVisible();
  await expect.poll(() => draftStep(page, 'screenshots')).toBe('recognize');
  await reopen(page, '/import/screenshot');
  await expect(page.getByText('Die Texterkennung startet noch einmal.', { exact: false })).toBeVisible();
  await expect(page.getByText('Die Texterkennung hat nicht geklappt', { exact: false })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Bild 1')).toBeVisible();

  // back arrow asks; "Verwerfen" removes the pictures
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page.getByRole('dialog', { name: 'Import verwerfen?' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Import verwerfen?' }).getByRole('button', { name: 'Verwerfen' }).click();
  await expect(page).toHaveURL(/#\/import$/);
  await expect.poll(() => draftStored(page, 'screenshots')).toBe(false);
});

test('the notice discards a restored draft right on the page', async ({ page }) => {
  await page.goto('./#/import/screenshot');
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await smallPng(page) });
  await expect.poll(() => draftStored(page, 'screenshots')).toBe(true);
  await reopen(page, '/import/screenshot');
  await page.getByRole('button', { name: 'Angefangenen Import verwerfen' }).click();
  await expect(page.getByText('Bild 1')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await expect.poll(() => draftStored(page, 'screenshots')).toBe(false);
  // nothing left to ask about
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page).toHaveURL(/#\/import$/);
});

test('a shared link keeps the draft of the same link and drops the one of another link', async ({ page }) => {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    return route.fulfill({ status: 404 });
  });
  await configureWorker(page);
  // KptnCook links wait for screenshots instead of starting by themselves (decision 177)
  const shared = 'https://mobile.kptncook.com/r/invented-7';
  await page.goto(`./?s=1#/import/url?url=${encodeURIComponent(shared)}`);
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await smallPng(page) });
  await expect.poll(() => draftStored(page, 'url')).toBe(true);

  // Android closed the app while taking screenshots: it opens again with the same shared link
  await page.goto(`./?s=2#/import/url?url=${encodeURIComponent(shared)}`);
  await expect(page.getByText('Angefangener Import')).toBeVisible();
  await expect(page.getByText('Bild 1')).toBeVisible();

  // another shared link starts a new import
  await page.goto(`./?s=3#/import/url?url=${encodeURIComponent('https://mobile.kptncook.com/r/invented-8')}`);
  await expect(page.getByLabel('Link zum Rezept')).toHaveValue('https://mobile.kptncook.com/r/invented-8');
  await expect.poll(() => draftStored(page, 'url')).toBe(false);
  await expect(page.getByText('Bild 1')).toHaveCount(0);
  await expect(page.getByText('Angefangener Import')).toHaveCount(0);
});
