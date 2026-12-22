import { expect, test, type Page } from '@playwright/test';
import { configureWorker, createRecipe, ingredientsList, openEditor, skipOnboarding } from './helpers';

/**
 * The question before leaving appears on the page itself (decision 249): the back gesture is caught by a
 * CloseWatcher (Chrome on Android) or, without one, by an extra history entry with the same address.
 *
 * `page.goBack()` is a history navigation, which a CloseWatcher does not see; those tests remove `CloseWatcher`
 * and check the extra entry (the way on the iPhone). The CloseWatcher itself is tested with Escape, which is a
 * close request in Chromium like the back gesture on Android.
 */

const WORKER = 'https://worker.test/';
const HUB = 'Rezept importieren';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
  // every page heading that was ever rendered (to prove the previous page never showed)
  await page.addInitScript(() => {
    const w = window as unknown as { __h1Seen: string[] };
    w.__h1Seen = [];
    const note = () => document.querySelectorAll('h1').forEach((h) => w.__h1Seen.push(h.textContent ?? ''));
    new MutationObserver(note).observe(document, { subtree: true, childList: true, characterData: true });
  });
});

const withoutCloseWatcher = (page: Page) => page.addInitScript(() => delete (window as unknown as { CloseWatcher?: unknown }).CloseWatcher);
const resetSeen = (page: Page) => page.evaluate(() => ((window as unknown as { __h1Seen: string[] }).__h1Seen = []));
const seen = (page: Page) => page.evaluate(() => (window as unknown as { __h1Seen: string[] }).__h1Seen);
const historyLength = (page: Page) => page.evaluate(() => history.length);
const onExtraEntry = (page: Page) => page.evaluate(() => (history.state as { recipLeaveGuard?: boolean } | null)?.recipLeaveGuard ?? false);
/** After the question closed the guard is armed again within a render; a person is never faster than that. */
const armed = (page: Page) => expect.poll(() => onExtraEntry(page)).toBe(true);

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

async function fakeWorker(page: Page) {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    return route.fulfill({ status: 404 });
  });
  await configureWorker(page);
}

/** Link import with one screenshot, reached from the import overview. */
async function linkWithShot(page: Page) {
  await fakeWorker(page);
  await page.goto('./?start=1#/import');
  await page.getByRole('link', { name: /Per Link/ }).click();
  await page.getByLabel('Link zum Rezept').fill('https://example.org/erfundene-suppe');
  await page.getByRole('button', { name: 'Screenshots hinzufügen' }).click();
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await smallPng(page) });
  await expect(page.getByText('Bild 1')).toBeVisible();
}

/** Screenshot import with one picture, reached from the import overview. */
async function screenshotWithShot(page: Page) {
  await page.goto('./?start=1#/import');
  await page.locator('a[href="#/import/screenshot"]').click();
  await expect(page).toHaveURL(/#\/import\/screenshot$/);
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: await smallPng(page) });
  await expect(page.getByText('Bild 1')).toBeVisible();
}

const importAsk = (page: Page) => page.getByRole('dialog', { name: 'Import verwerfen?' });
const editorAsk = (page: Page) => page.getByRole('dialog', { name: 'Änderungen verwerfen?' });

test.describe('without CloseWatcher (extra history entry)', () => {
  test.beforeEach(async ({ page }) => withoutCloseWatcher(page));

  test('link import: back asks on the page, keep, close without choice, discard', async ({ page }) => {
    await linkWithShot(page);
    await resetSeen(page);

    await armed(page);
    await page.goBack();
    await expect(importAsk(page)).toBeVisible();
    await expect(page).toHaveURL(/#\/import\/url$/);
    await expect(page.getByText('Bild 1')).toBeVisible();
    expect(await seen(page)).not.toContain(HUB);

    // closing without a choice stays; the next back asks again
    await page.keyboard.press('Escape');
    await expect(importAsk(page)).toHaveCount(0);
    await expect(page.getByText('Bild 1')).toBeVisible();
    await armed(page);
    await page.goBack();
    await expect(importAsk(page)).toBeVisible();
    expect(await seen(page)).not.toContain(HUB);

    // "Behalten" really goes back, the draft stays
    await importAsk(page).getByRole('button', { name: 'Behalten' }).click();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/#\/import$/);
    await page.getByRole('link', { name: /Per Link/ }).click();
    await expect(page.getByText('Angefangener Import')).toBeVisible();
    await expect(page.getByText('Bild 1')).toBeVisible();

    // "Verwerfen" removes it and goes back
    await armed(page);
    await page.goBack();
    await importAsk(page).getByRole('button', { name: 'Verwerfen' }).click();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();
    await page.getByRole('link', { name: /Per Link/ }).click();
    await expect(page.getByLabel('Link zum Rezept')).toHaveValue('');

    // without a draft one back is enough
    await page.goBack();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();
    await expect(importAsk(page)).toHaveCount(0);
  });

  test('screenshot import: back asks on the page; removing the pictures removes the extra entry', async ({ page }) => {
    await screenshotWithShot(page);
    await resetSeen(page);

    await armed(page);
    await page.goBack();
    await expect(importAsk(page)).toBeVisible();
    await expect(page).toHaveURL(/#\/import\/screenshot$/);
    await expect(page.getByText('Bild 1')).toBeVisible();
    expect(await seen(page)).not.toContain(HUB);
    await importAsk(page).getByRole('button', { name: 'Schließen' }).click();
    await expect(importAsk(page)).toHaveCount(0);

    // the draft becomes empty: no back is left that leads nowhere
    const before = await historyLength(page);
    await page.getByRole('button', { name: 'Bild entfernen' }).click();
    await expect(page.getByText('Bild 1')).toHaveCount(0);
    await expect.poll(() => onExtraEntry(page)).toBe(false);
    expect(await historyLength(page)).toBe(before);
    await page.goBack();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();
    await expect(importAsk(page)).toHaveCount(0);
  });

  test('screenshot import: after saving, back does not lead to an empty import page', async ({ page }) => {
    await screenshotWithShot(page);
    await page.evaluate(() =>
      (window as unknown as { __recipFakeOcr: (p: string[][]) => void }).__recipFakeOcr([['Erfundene Pfanne', '200 g Reis', '1. Den Reis kochen.']]),
    );
    await page.getByRole('button', { name: 'Text erkennen' }).click();
    await expect(page.getByLabel('Titel')).toHaveValue('Erfundene Pfanne');
    await page.getByRole('button', { name: 'Rezept anlegen' }).click();
    await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();
    await expect(importAsk(page)).toHaveCount(0);
  });

  test('editor: back asks on the page, keep editing, close, discard; saving and no change go back at once', async ({ page }) => {
    await createRecipe(page, { title: 'Linsensuppe', ingredients: '200 g Linsen', steps: 'Kochen.' });
    await openEditor(page);
    await page.getByLabel('Titel').fill('Rote Linsensuppe');
    await resetSeen(page);

    await armed(page);
    await page.goBack();
    await expect(editorAsk(page)).toBeVisible();
    await expect(page).toHaveURL(/\/edit$/);
    expect(await seen(page)).not.toContain('Linsensuppe');
    await editorAsk(page).getByRole('button', { name: 'Weiter bearbeiten' }).click();
    await expect(page.getByLabel('Titel')).toHaveValue('Rote Linsensuppe');

    await armed(page);
    await page.goBack();
    await expect(editorAsk(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(editorAsk(page)).toHaveCount(0);
    await armed(page);
    await page.goBack();
    await expect(editorAsk(page)).toBeVisible();
    expect(await seen(page)).not.toContain('Linsensuppe');
    await editorAsk(page).getByRole('button', { name: 'Verwerfen' }).click();
    await expect(page.getByRole('heading', { name: 'Linsensuppe', level: 1 })).toBeVisible();

    // saved: back from the recipe goes to the list, not into the editor
    await openEditor(page);
    await page.getByLabel('Titel').fill('Rote Linsensuppe');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('heading', { name: 'Rote Linsensuppe', level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/#\/$/);

    // nothing changed: one back leaves
    await page.getByText('Rote Linsensuppe').first().click();
    await openEditor(page);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Rote Linsensuppe', level: 1 })).toBeVisible();
    await expect(editorAsk(page)).toHaveCount(0);
  });
});

test.describe('with CloseWatcher', () => {
  test('link import: the close request asks without any navigation; an open sheet closes first', async ({ page }) => {
    expect(await page.evaluate(() => 'CloseWatcher' in window)).toBe(true);
    await linkWithShot(page);
    const before = await historyLength(page);
    await resetSeen(page);

    await page.keyboard.press('Escape');
    await expect(importAsk(page)).toBeVisible();
    await expect(page).toHaveURL(/#\/import\/url$/);
    expect(await seen(page)).not.toContain(HUB);
    // no extra entry is needed
    expect(await historyLength(page)).toBe(before);

    // Escape closes the question (its own sheet); the next close request asks again
    await page.keyboard.press('Escape');
    await expect(importAsk(page)).toHaveCount(0);
    await page.getByLabel('Link zum Rezept').click();
    await page.keyboard.press('Escape');
    await expect(importAsk(page)).toBeVisible();
    await importAsk(page).getByRole('button', { name: 'Behalten' }).click();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();

    // back in the draft, a history back still asks (through the router, as before)
    await page.getByRole('link', { name: /Per Link/ }).click();
    await expect(page.getByText('Bild 1')).toBeVisible();
    await page.goBack();
    await expect(importAsk(page)).toBeVisible();
    await importAsk(page).getByRole('button', { name: 'Verwerfen' }).click();
    await expect(page.getByRole('heading', { name: HUB, level: 1 })).toBeVisible();
  });

  test('editor: an open sheet closes first, then the close request asks', async ({ page }) => {
    await createRecipe(page, { title: 'Linsensuppe', ingredients: '200 g Linsen', steps: 'Kochen.' });
    await openEditor(page);
    await page.getByLabel('Titel').fill('Rote Linsensuppe');
    await (await ingredientsList(page)).getByRole('button', { name: /200 g Linsen/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Zutat bearbeiten' });
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(editorAsk(page)).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(editorAsk(page)).toBeVisible();
    await editorAsk(page).getByRole('button', { name: 'Weiter bearbeiten' }).click();
    await expect(page.getByLabel('Titel')).toHaveValue('Rote Linsensuppe');
    await page.getByLabel('Titel').click();
    await page.keyboard.press('Escape');
    await expect(editorAsk(page)).toBeVisible();
    await editorAsk(page).getByRole('button', { name: 'Verwerfen' }).click();
    await expect(page.getByRole('heading', { name: 'Linsensuppe', level: 1 })).toBeVisible();
  });
});
