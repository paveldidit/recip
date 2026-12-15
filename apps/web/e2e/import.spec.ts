import { expect, test } from '@playwright/test';
import { configureWorker, skipOnboarding } from './helpers';

const WORKER = 'https://worker.test/';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('link import accepts shared text with a link and www. addresses (U13)', async ({ page }) => {
  await page.goto('./#/import/url');
  const field = page.getByLabel('Link zum Rezept');
  await field.fill('Schau mal 😍 www.example.org/rezept/123');
  await field.blur();
  await expect(page.getByText('Darin ist kein Link zu finden', { exact: false })).toHaveCount(0);
  await field.fill('nur Text');
  await field.blur();
  await expect(page.getByText('Darin ist kein Link zu finden', { exact: false })).toBeVisible();
});

test('a failed text recognition is shown where it can be seen (U14)', async ({ page }) => {
  // no OCR engine download → recognition fails
  await page.route(/tesseract|jsdelivr|unpkg|traineddata/, (route) => route.abort());
  await page.goto('./#/import/screenshot');
  const png = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 30;
    canvas.height = 60;
    canvas.getContext('2d')?.fillRect(0, 0, 30, 60);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page.locator('input[type=file]:not([capture])').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByRole('button', { name: 'Text erkennen' }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(alert).toBeInViewport({ ratio: 1 });
  // not covered by the bottom navigation
  const covered = await alert.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
    return !hit || !el.contains(hit);
  });
  expect(covered).toBe(false);
});

test('leaving the link import while it loads does not pull you into the editor later (U16)', async ({ page }) => {
  let release: () => void = () => undefined;
  const slow = new Promise<void>((r) => (release = r));
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      await slow;
      return body({ ok: true, recipe: { title: 'Langsame Suppe', ingredients: [{ text: '1 Zwiebel' }], steps: ['Kochen.'], sourceUrl: 'https://example.org/suppe', extractor: 'test' } });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();
  await expect(page.getByLabel('Adresse des Import-Dienstes')).toHaveValue('https://worker.test');

  await page.goto('./#/import/url');
  await page.getByLabel('Link zum Rezept').fill('https://example.org/suppe');
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await expect(page.getByText('Rezept wird geladen …')).toBeVisible();
  await page.getByRole('link', { name: 'Einkauf', exact: true }).click();
  release();
  await expect(page.getByText('„Langsame Suppe“ ist importiert und wartet unter „Neu importiert“.')).toBeVisible();
  await expect(page).not.toHaveURL(/edit/);
  await page.getByRole('button', { name: 'Rezept öffnen' }).click();
  await expect(page).toHaveURL(/edit\?review=1/);

  // the start page says that a recipe waits in the inbox (U35)
  await page.goto('./#/');
  const hint = page.getByRole('link', { name: /1 importiertes Rezept wartet/ });
  await expect(hint).toBeVisible();
  await expect(page.getByText('Importierte Rezepte erscheinen hier', { exact: false })).toBeVisible();
  await hint.click();
  await expect(page).toHaveURL(/#\/import\/inbox$/);
});

test.describe('U16 while the next page is still loading', () => {
  // page.route does not see requests the service worker answers from its cache
  test.use({ serviceWorkers: 'block' });

  test('leaving the link import counts even before the next page has loaded (U16)', async ({ page }) => {
    let release: () => void = () => undefined;
    const slow = new Promise<void>((r) => (release = r));
    let releaseChunk: () => void = () => undefined;
    const chunkHeld = new Promise<void>((r) => (releaseChunk = r));
    let chunkRequested = false;
    await page.route(`${WORKER}**`, async (route) => {
      const url = new URL(route.request().url());
      const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
      if (url.pathname === '/health') return body({ ok: true });
      if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
      if (url.pathname === '/import') {
        await slow;
        return body({ ok: true, recipe: { title: 'Langsame Suppe', ingredients: [{ text: '1 Zwiebel' }], steps: ['Kochen.'], sourceUrl: 'https://example.org/suppe', extractor: 'test' } });
      }
      return route.fulfill({ status: 404 });
    });
    // the code of the shopping page arrives only after the import is done: until then the router keeps the old page
    await page.route('**/assets/ShoppingPage-*.js', async (route) => {
      chunkRequested = true;
      await chunkHeld;
      await route.continue();
    });
    await page.goto('./#/settings/worker');
    await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
    await page.getByLabel('Schlüssel').fill('test-key');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

    await page.goto('./#/import/url');
    await page.getByLabel('Link zum Rezept').fill('https://example.org/suppe');
    await page.getByRole('button', { name: 'Importieren', exact: true }).click();
    await expect(page.getByText('Rezept wird geladen …')).toBeVisible();
    await page.getByRole('link', { name: 'Einkauf', exact: true }).click();
    await expect.poll(() => chunkRequested).toBe(true);
    await expect(page).toHaveURL(/#\/shopping/);
    release();
    await expect(page.getByText('„Langsame Suppe“ ist importiert und wartet unter „Neu importiert“.')).toBeVisible();
    releaseChunk();
    await expect(page.getByRole('heading', { name: 'Einkaufsliste' })).toBeVisible();
    await expect(page).not.toHaveURL(/edit/);
  });
});

test('the import queue counts only while it runs and names the outcome at the end', async ({ page }) => {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      const { url: link } = route.request().postDataJSON() as { url: string };
      const complete = link.endsWith('/eintopf');
      return body({
        ok: true,
        recipe: {
          title: complete ? 'Linsen-Eintopf' : 'Halbes Rezept',
          ingredients: [{ text: '200 g Linsen' }],
          steps: complete ? ['Kochen.'] : [],
          sourceUrl: link,
          extractor: 'test',
        },
      });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

  await page.goto('./#/import/bulk');
  await page.getByRole('textbox', { name: 'Links' }).fill('https://example.org/eintopf\nhttps://example.org/halb');
  await page.getByRole('button', { name: '2 Links importieren' }).click();
  const queue = page.getByRole('region', { name: 'Warteschlange' });
  await expect(queue.getByText('1 importiert · 1 zu prüfen')).toBeVisible({ timeout: 15_000 });
  await expect(queue.getByText(/von 2 fertig/)).toHaveCount(0);
  await expect(queue.getByRole('link', { name: 'Zu „Neu importiert“' })).toBeVisible();

  await page.goto('./#/import');
  await expect(page.getByRole('link', { name: /Import-Warteschlange/ })).toContainText('1 importiert · 1 zu prüfen');
});

test('a single KptnCook link is tried once; a teaser page leads to the screenshot import', async ({ page }) => {
  const asked: string[] = [];
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      asked.push((route.request().postDataJSON() as { url: string }).url);
      return body({ ok: false, error: 'unsupported-source', redirect: 'screenshot' }, 422);
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

  await page.goto('./#/import/url');
  await page.getByLabel('Link zum Rezept').fill('https://mobile.kptncook.com/r/invented-1');
  await expect(page.getByText('Über einen KptnCook-Link kommen Titel, Bild, Zutaten und die ersten Schritte', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await expect(page.getByText('KptnCook-Rezept per Screenshot')).toBeVisible();
  expect(asked).toEqual(['https://mobile.kptncook.com/r/invented-1']);
  await page.getByRole('link', { name: 'Import über Fotos und Screenshots öffnen' }).click();
  await expect(page).toHaveURL(/import\/screenshot/);
});

test('a video link without a recipe points to screenshots; the page explains how links get here (U38, U39)', async ({ page }) => {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') return body({ ok: false, error: 'no-recipe-found' }, 422);
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

  await page.goto('./#/import/url');
  await page.getByText('So kommt ein Link hierher').click();
  await expect(page.getByText('„Einfügen erlauben“', { exact: false })).toBeVisible();
  await page.getByLabel('Link zum Rezept').fill('https://www.tiktok.com/@someone/video/123');
  await expect(page.getByText('Bei TikTok, Instagram und YouTube', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await expect(page.getByText('Rezept aus einem Video per Screenshot')).toBeVisible();
  await expect(page.getByText('Import hat nicht geklappt')).toHaveCount(0);
  await page.getByRole('link', { name: 'Import über Fotos und Screenshots öffnen' }).click();
  await expect(page).toHaveURL(/import\/screenshot/);
});

test('buttons are not greyed out without a reason; they say what is missing (U43)', async ({ page }) => {
  await page.route(`${WORKER}**`, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, capabilities: [] }) }));
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();
  await page.goto('./#/import/url');
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await expect(page.getByText('Füge zuerst einen Link ein.')).toBeVisible();

  await page.goto('./#/settings/sync');
  await page.getByRole('button', { name: 'Verbindung testen' }).click();
  await expect(page.getByText('Bitte Benutzername, Repository und Token ausfüllen.')).toBeVisible();

  await page.goto('./#/shopping');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByLabel('Artikel hinzufügen')).toBeFocused();
});

test('a KptnCook link with only the first steps is imported and marked for completion', async ({ page }) => {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      return body({
        ok: true,
        recipe: {
          title: 'Erfundene Ofenbowl',
          ingredients: [{ text: '250 g Süßkartoffel' }, { text: '1 Zwiebel' }],
          steps: ['Ofen vorheizen.', 'Süßkartoffel würfeln.'],
          sourceUrl: 'https://mobile.kptncook.com/r/invented-4',
          sourceName: 'KptnCook',
          extractor: 'kptncook',
          warnings: ['partial-steps'],
        },
      });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

  await page.goto('./#/import/url');
  await page.getByLabel('Link zum Rezept').fill('https://mobile.kptncook.com/r/invented-4');
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await expect(page).toHaveURL(/edit\?review=1/);
  await expect(page.getByText('Die Quelle zeigt nur die ersten Schritte', { exact: false })).toBeVisible();
  await page.goto('./#/import/inbox');
  await expect(page.getByText('Schritte unvollständig')).toBeVisible();
});

test('a KptnCook link plus screenshots of the missing steps becomes one recipe with all steps', async ({ page }) => {
  const asked: string[] = [];
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      asked.push((route.request().postDataJSON() as { url: string }).url);
      // what the worker reads from a JSON-LD page with two steps (invented recipe)
      return body({
        ok: true,
        recipe: {
          title: 'Erfundene Ofenbowl',
          ingredients: [{ text: '250 g Süßkartoffel' }, { text: '1 Zwiebel' }],
          steps: ['Den Ofen auf 200 °C vorheizen.', 'Die Süßkartoffel schälen und in Würfel schneiden.'],
          sourceUrl: 'https://mobile.kptncook.com/r/invented-6',
          sourceName: 'KptnCook',
          extractor: 'kptncook',
          warnings: ['partial-steps'],
        },
      });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

  await page.goto('./#/import/url');
  await page.getByLabel('Link zum Rezept').fill('https://mobile.kptncook.com/r/invented-6');
  // KptnCook: the screenshot section is open right away and says why
  await expect(page.getByRole('button', { name: 'Screenshots hinzufügen' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Über einen KptnCook-Link kommen Titel, Bild, Zutaten und die ersten Schritte', { exact: false })).toBeVisible();

  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 120;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 60, 120);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByText('Bild 1')).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { __recipFakeOcr: (p: string[][]) => void }).__recipFakeOcr([
      [
        '250 g Süßkartoffel',
        '2. Die Susskartoffel schalen und in Wurfel schneiden.',
        '3. Die Zwiebel in Ringe schneiden und mit den Würfeln mischen.',
        '4. Alles 25 Minuten im Ofen backen.',
      ],
    ]),
  );
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();

  // assignment before saving: link steps locked on top, the ingredient line from the screenshot ignored
  await expect(page.getByText('„Erfundene Ofenbowl“: Zutaten und 2 Schritte kommen aus dem Link.')).toBeVisible();
  const locked = page.getByRole('list', { name: 'Schritte aus dem Link' });
  await expect(locked.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /Ignorieren\s*250 g Süßkartoffel/ })).toBeVisible();
  const added = page.getByTestId('new-steps').getByRole('listitem');
  await expect(added).toHaveCount(2);
  await expect(added.first()).toContainText('Zwiebel in Ringe');
  await expect(page.getByText('1 Schritt aus den Screenshots steht schon im Link', { exact: false })).toBeVisible();
  expect(asked).toEqual(['https://mobile.kptncook.com/r/invented-6']);

  await page.getByRole('button', { name: 'Rezept speichern' }).click();
  await expect(page).toHaveURL(/edit\?review=1/);
  const steps = await page.getByRole('textbox', { name: 'Zubereitung' }).inputValue();
  const lines = steps.split('\n').filter(Boolean);
  expect(lines).toHaveLength(4);
  expect(lines[0]).toContain('Ofen auf 200');
  expect(lines[2]).toContain('Zwiebel in Ringe');
  expect(lines[3]).toContain('25 Minuten');
  await expect(page.getByText('Die Quelle zeigt nur die ersten Schritte', { exact: false })).toHaveCount(0);
  await page.goto('./#/import/inbox');
  await expect(page.getByText('Aus Bildern erkannt – Text prüfen')).toBeVisible();
  await expect(page.getByText('Schritte unvollständig')).toHaveCount(0);
});

test('link with screenshots: lines of a step already in the link show "Im Link" and can be appended anyway (decision 218)', async ({ page }) => {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      // invented recipe, the page shows the first two steps
      return body({
        ok: true,
        recipe: {
          title: 'Erfundener Linsentopf',
          ingredients: [{ text: '200 g Linsen' }, { text: '1 Möhre' }],
          steps: ['Die Linsen waschen.', 'Die Möhre schälen und in feine Scheiben schneiden.'],
          sourceUrl: 'https://mobile.kptncook.com/r/invented-7',
          sourceName: 'KptnCook',
          extractor: 'kptncook',
          warnings: ['partial-steps'],
        },
      });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill('worker.test');
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();

  await page.goto('./#/import/url');
  await page.getByLabel('Link zum Rezept').fill('https://mobile.kptncook.com/r/invented-7');
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 120;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 60, 120);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  await page.locator('input[type=file][multiple]').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByText('Bild 1')).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { __recipFakeOcr: (p: string[][]) => void }).__recipFakeOcr([
      ['Alles parat?', 'Die Mohre schalen und in feine Scheiben schneiden.', 'Die Linsen mit Wasser 20 Minuten kochen.'],
    ]),
  );
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();

  // the line of the step the link has: grey "Im Link", not "Zubereitung"
  const repeated = page.getByRole('button', { name: /Im Link\s*Die Mohre schalen/ });
  await expect(repeated).toBeVisible();
  await expect(page.getByRole('button', { name: /Zubereitung\s*Die Linsen mit Wasser/ })).toBeVisible();
  await expect(page.getByText('Zeilen mit „Im Link“ stehen schon im Rezept', { exact: false })).toBeVisible();
  const added = page.getByTestId('new-steps').getByRole('listitem');
  await expect(added).toHaveCount(1);

  // "Zubereitung" appends it anyway
  await repeated.click();
  await page.getByRole('button', { name: 'Zuordnung ändern: Zubereitung' }).click();
  await expect(page.getByRole('button', { name: /Zubereitung\s*Die Mohre schalen/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Im Link/ })).toHaveCount(0);
  await expect(added).toHaveCount(2);
  await expect(added.first()).toContainText('Die Mohre schalen');

  await page.getByRole('button', { name: 'Rezept speichern' }).click();
  await expect(page).toHaveURL(/edit\?review=1/);
  const steps = (await page.getByRole('textbox', { name: 'Zubereitung' }).inputValue()).split('\n').filter(Boolean);
  expect(steps).toHaveLength(4);
  expect(steps[2]).toContain('Die Mohre schalen');
  expect(steps[3]).toContain('20 Minuten kochen');
});

/** F32: the import hub fits on a phone without scrolling (decision 228). */
const hubScreens = [
  { name: 'Pixel 7 (412 × 915)', width: 412, height: 915 },
  { name: '360 × 780', width: 360, height: 780 },
];

for (const s of hubScreens) {
  test(`import hub on ${s.name}: all tiles and "Neu importiert" sit above the bottom bar`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await configureWorker(page); // without the import service a warning card sits above the tiles
    await page.goto('./#/import');
    const tiles = page.locator('main ul').first().getByRole('link');
    await expect(tiles).toHaveCount(6);
    const barTop = await page.getByRole('navigation', { name: 'Hauptnavigation' }).evaluate((el) => el.getBoundingClientRect().top);
    const inbox = page.getByRole('link', { name: /Neu importiert/ });
    await expect(inbox).toBeVisible();
    const bottoms = await page.evaluate(() => {
      const list = document.querySelector('main ul');
      const items = [...(list?.querySelectorAll('a') ?? [])];
      return items.map((a) => a.getBoundingClientRect().bottom);
    });
    for (const b of bottoms) expect(b).toBeLessThan(barTop);
    expect((await inbox.boundingBox())!.y + (await inbox.boundingBox())!.height).toBeLessThan(barTop);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test('import hub with 150 % text: nothing runs sideways, tiles stay at least 44 px high', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '150%';
    });
  });
  await configureWorker(page);
  await page.goto('./#/import');
  const tiles = page.locator('main ul').first().getByRole('link');
  await expect(tiles).toHaveCount(6);
  for (let i = 0; i < 6; i++) expect((await tiles.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
