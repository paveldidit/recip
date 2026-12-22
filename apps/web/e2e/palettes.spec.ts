import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './helpers';

/** Custom colour palettes (decisions 271–274). */
test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

const html = (page: Page) => page.locator('html');
const token = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(`--recip-${n}`).trim(), name);
const card = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
// exact: the switch "Zutaten auf Deutsch" on the display page has "Namen" in its label
const nameField = (page: Page) => page.getByRole('textbox', { name: 'Name', exact: true });
const ask = (page: Page) => page.getByRole('dialog', { name: 'Änderungen verwerfen?' });

/**
 * Going back restores the scroll position for a moment (app/scroll.ts) and would move the page away under the next click.
 * A touch or a key ends that; Playwright's click is neither.
 */
const stopScrollRestore = (page: Page) => page.keyboard.press('Shift');

async function openNew(page: Page) {
  await page.goto('./#/settings/display');
  await tapNew(page);
}

/** The page loads on demand: wait for it, or the next step still hits the display page. */
async function tapNew(page: Page) {
  await page.getByRole('button', { name: 'Palette anlegen' }).click();
  await expect(page.getByRole('heading', { name: 'Palette anlegen', level: 1 })).toBeVisible();
}

async function create(page: Page, name: string, code: string) {
  await openNew(page);
  await page.getByLabel('Farbcode').fill(code);
  await nameField(page).fill(name);
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(card(page, name)).toHaveAttribute('aria-checked', 'true');
  await stopScrollRestore(page);
}

test('create a palette: starts with the scheme in use, preview follows, chosen after saving', async ({ page }) => {
  await openNew(page);
  await expect(nameField(page)).toHaveValue('Eigene Palette');
  await expect(page.getByLabel('Farbcode')).toHaveValue(await token(page, 'accent')); // forest

  const button = page.locator('[data-preview=light]').getByText('Jetzt kochen');
  const before = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.getByRole('button', { name: 'Dunkles Violett' }).click();
  await expect(page.getByLabel('Farbcode')).toHaveValue('#504799');
  expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(before);

  // slider of another colour: no longer the suggestion, and back again
  const second = page.getByTestId('palette-second');
  await second.getByRole('button', { name: /Zweite Farbe/ }).click();
  await expect(second).toContainText('Vorschlag');
  const suggested = await page.getByLabel('Farbcode').inputValue();
  await page.getByLabel('Farbton').fill('20');
  await expect(page.getByLabel('Farbcode')).not.toHaveValue(suggested);
  await page.getByRole('button', { name: 'Zurück auf Vorschlag' }).click();
  await expect(page.getByLabel('Farbcode')).toHaveValue(suggested);

  // a wrong code is not saved
  await page.getByLabel('Farbcode').fill('blau');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Bitte einen Farbcode wie #0E7C86 eingeben.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Palette anlegen', level: 1 })).toBeVisible();
  await page.getByLabel('Farbcode').fill('#fff');

  await nameField(page).fill('');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Gib der Palette einen Namen.')).toBeVisible();
  await nameField(page).fill('Abendblau');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(card(page, 'Abendblau')).toHaveAttribute('aria-checked', 'true');
  await expect(html(page)).toHaveAttribute('data-color-theme', 'custom');
  expect(await token(page, 'accent')).toBe('#504799');

  // the editor is not left behind in the history
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Palette anlegen', level: 1 })).toHaveCount(0);
});

test('the start shows the palette at once, never other colours', async ({ page }) => {
  await create(page, 'Meer', '0E7C86');
  await page.getByRole('radio', { name: 'Dunkel', exact: true }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  const bg = await token(page, 'bg');
  await page.addInitScript(() => {
    const w = window as unknown as { __themes: string[] };
    w.__themes = [];
    // every scheme the page ever had, and the background in every frame
    new MutationObserver(() => w.__themes.push(document.documentElement.getAttribute('data-color-theme') ?? '')).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-color-theme'] });
    const frame = () => {
      if (document.body) w.__themes.push(getComputedStyle(document.documentElement).getPropertyValue('--recip-bg').trim());
      if (w.__themes.length < 60) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await page.reload();
  await expect(card(page, 'Meer')).toHaveAttribute('aria-checked', 'true');
  const seen = await page.evaluate(() => [...new Set((window as unknown as { __themes: string[] }).__themes)].sort());
  expect(seen).toEqual([bg, 'custom'].sort());
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', bg);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /\/manifest-fjord-dark\.webmanifest$/);

  // without the stored copy: read from the database, then applied
  await page.evaluate(() => localStorage.removeItem('recip.customPalette'));
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-color-theme', 'custom');
  expect(await token(page, 'bg')).toBe(bg);
});

test('yellow offers the choice, other colours do not', async ({ page }) => {
  await openNew(page);
  const choice = page.getByRole('radiogroup', { name: 'Auf hellen Seiten' });
  await expect(choice).toHaveCount(0);
  await page.getByLabel('Farbcode').fill('FFE500');
  await expect(choice.getByRole('radio', { name: 'Farbe dunkler machen' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('palette-notes')).toContainText('reciP macht sie dort dunkler');
  await choice.getByRole('radio', { name: 'Dunkle Knöpfe, Farbe als Fläche' }).click();
  await expect(page.getByTestId('palette-notes')).toContainText('deine Farbe füllt die Markierungen');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(card(page, 'Eigene Palette')).toHaveAttribute('aria-checked', 'true');
  expect(await token(page, 'accent')).not.toBe('#7A6D00');

  // the choice is still there when changing the palette; a colour like the red for deleting gets a note
  await stopScrollRestore(page);
  await page.getByRole('button', { name: 'Eigene Palette ändern' }).click();
  await expect(choice.getByRole('radio', { name: 'Dunkle Knöpfe, Farbe als Fläche' })).toHaveAttribute('aria-checked', 'true');
  await page.getByLabel('Farbcode').fill('A8463A');
  await expect(choice).toHaveCount(0);
  await expect(page.getByTestId('palette-notes')).toContainText('ähnelt dem Rot');
});

test('delete while in use: colours stay, card says "Gelöscht", undo and another scheme', async ({ page }) => {
  await create(page, 'Meer', '0E7C86');
  const bg = await token(page, 'bg');
  await page.getByRole('button', { name: 'Meer ändern' }).click();
  await page.getByRole('button', { name: 'Palette löschen' }).click();
  await expect(card(page, 'Meer, gelöscht')).toContainText('Gelöscht');
  await expect(page.getByRole('button', { name: 'Meer ändern' })).toHaveCount(0);
  expect(await token(page, 'bg')).toBe(bg);

  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(card(page, 'Meer')).toHaveAttribute('aria-checked', 'true');
  await stopScrollRestore(page);

  await page.getByRole('button', { name: 'Meer ändern' }).click();
  await page.getByRole('button', { name: 'Palette löschen' }).click();
  await expect(card(page, 'Meer, gelöscht')).toBeVisible();
  await page.reload();
  await expect(card(page, 'Meer, gelöscht')).toBeVisible();
  expect(await token(page, 'bg')).toBe(bg);
  await stopScrollRestore(page);
  await card(page, 'Taube').click();
  await expect(card(page, 'Meer, gelöscht')).toHaveCount(0);
  await expect(html(page)).toHaveAttribute('data-color-theme', 'dove');
});

test('leaving with changes asks, without changes it does not', async ({ page }) => {
  await openNew(page);
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Darstellung', level: 1 })).toBeVisible();

  await stopScrollRestore(page);
  await tapNew(page);
  await nameField(page).fill('Halb fertig');
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await ask(page).getByRole('button', { name: 'Weiter bearbeiten' }).click();
  await expect(nameField(page)).toHaveValue('Halb fertig');
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await ask(page).getByRole('button', { name: 'Verwerfen' }).click();
  await expect(page.getByRole('heading', { name: 'Darstellung', level: 1 })).toBeVisible();
  await expect(card(page, 'Halb fertig')).toHaveCount(0);
});

test('at 12 palettes "Palette anlegen" says that one has to go first', async ({ page }) => {
  await create(page, 'Erste', '0E7C86');
  await page.evaluate(async () => {
    const name = (await indexedDB.databases()).find((d) => d.name?.startsWith('recip'))!.name!;
    const db = await new Promise<IDBDatabase>((res) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => res(r.result);
    });
    const tx = db.transaction('settingsShared', 'readwrite');
    for (let i = 2; i <= 12; i++)
      tx.objectStore('settingsShared').put({ id: `palette:t${i}`, type: 'palette', value: { name: `Nr ${i}`, main: '#504799', order: i }, updatedAt: '1', updatedBy: 'test' });
    await new Promise((res) => (tx.oncomplete = res));
    db.close();
  });
  await page.reload();
  await expect(card(page, 'Nr 12')).toBeVisible();
  await stopScrollRestore(page);
  await page.getByRole('button', { name: 'Palette anlegen' }).click();
  await expect(page.getByText('Es gibt schon 12 eigene Paletten. Lösche zuerst eine.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Darstellung', level: 1 })).toBeVisible();
});

test('font 200 %, 360 px: nothing runs over, the preview stays small, touch targets are large enough', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    });
  });
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  await openNew(page);
  await page.getByLabel('Farbcode').fill('FFE500');
  await expect(page.getByLabel('Helligkeit')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Farbe dunkler machen' })).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(360);
  expect((await page.getByTestId('palette-preview').boundingBox())!.height).toBeLessThanOrEqual(640 / 3);
  for (const [field, name] of [['second', /Zweite Farbe/], ['base', /Seitenton/], ['nav', /Leiste unten/]] as const) {
    await page.getByTestId(`palette-${field}`).getByRole('button', { name }).click();
    await page.getByLabel('Kräftigkeit').fill('0.1');
    // no slider where it would change nothing (decision 274)
    await expect(page.getByLabel('Helligkeit')).toHaveCount(field === 'nav' ? 1 : 0);
    await expect(page.getByText(/bestimmt reciP, damit alles lesbar bleibt/)).toHaveCount(field === 'nav' ? 0 : 1);
    expect(await width(), field).toBeLessThanOrEqual(360);
  }
  await nameField(page).fill('Donaudampfschifffahrtsge');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(card(page, 'Donaudampfschifffahrtsge')).toBeVisible();
  // the message with the long name stays on the screen
  const message = (await page.getByRole('status').filter({ hasText: 'gespeichert' }).boundingBox())!;
  expect(message.x).toBeGreaterThanOrEqual(0);
  expect(message.x + message.width).toBeLessThanOrEqual(360);
  expect(await width()).toBeLessThanOrEqual(360);
  const pencil = page.getByRole('button', { name: 'Donaudampfschifffahrtsge ändern' });
  const box = (await pencil.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await stopScrollRestore(page);
  await pencil.click();
  await page.getByRole('button', { name: 'Palette löschen' }).click();
  await expect(page.getByText(/Diese Palette ist gelöscht/)).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(360);
});
