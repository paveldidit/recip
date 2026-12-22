import { expect, test, type Page } from '@playwright/test';
import { changelogEntries } from '../src/i18n/de/changelog';
import { createRecipe, skipOnboarding } from './helpers';

// "Neu in reciP" (decision 268): sheet once after an update, list behind the app version on "Einstellungen".

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

const latest = changelogEntries[0]!;
const second = changelogEntries[1]!;
const oldest = changelogEntries[changelogEntries.length - 1]!;

function readSeen(page: Page) {
  return page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const req = indexedDB.open('recip');
        req.onsuccess = () => {
          const get = req.result.transaction('kv').objectStore('kv').get('changelogSeen');
          get.onsuccess = () => resolve((get.result as { value?: unknown } | undefined)?.value);
        };
      }),
  );
}

/** Pretends the phone last showed `id`: the next start looks like the first one after an update. */
function setSeen(page: Page, id: string) {
  return page.evaluate(
    (value) =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open('recip');
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put({ key: 'changelogSeen', value });
          tx.oncomplete = () => resolve();
        };
      }),
    id,
  );
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Neu in reciP' });

test('a new install shows nothing and remembers the current state', async ({ page }) => {
  await page.goto('./#/');
  await expect.poll(() => readSeen(page)).toBe(latest.id);
  await page.reload();
  await expect(page.locator('main header').first()).toBeVisible();
  await page.waitForTimeout(500);
  await expect(sheet(page)).toHaveCount(0);
});

test('after an update the sheet shows the new entries once', async ({ page }) => {
  await page.goto('./#/');
  await expect.poll(() => readSeen(page)).toBe(latest.id);
  await setSeen(page, second.id);
  await page.reload();
  const dialog = sheet(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: latest.title })).toBeVisible();
  await expect(dialog.getByTestId('changelog-entry')).toHaveCount(1);
  await expect(dialog.getByText(latest.items[0]!)).toBeVisible();
  // one entry only: no way to the full list needed
  await expect(dialog.getByRole('button', { name: 'Alle Änderungen' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Schließen' }).last().click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => readSeen(page)).toBe(latest.id);

  await page.reload();
  await page.waitForTimeout(500);
  await expect(sheet(page)).toHaveCount(0);
});

test('with many new entries the sheet shows the newest three and leads to all changes', async ({ page }) => {
  await page.goto('./#/');
  await expect.poll(() => readSeen(page)).toBe(latest.id);
  await setSeen(page, oldest.id);
  await page.reload();
  const dialog = sheet(page);
  await expect(dialog.getByTestId('changelog-entry')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Alle Änderungen' }).click();
  await expect(page).toHaveURL(/#\/changelog$/);
  await expect(page.getByRole('heading', { name: 'Neu in reciP', level: 1 })).toBeVisible();
  await expect(page.getByTestId('changelog-entry')).toHaveCount(changelogEntries.length);
  await expect.poll(() => readSeen(page)).toBe(latest.id);
});

test('the sheet waits while cooking and appears on the start page', async ({ page }) => {
  await createRecipe(page, { title: 'Kochtest', ingredients: '1 Zwiebel', steps: 'Zwiebel schneiden.' });
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page).toHaveURL(/\/cook/);
  await setSeen(page, second.id);
  await page.reload();
  await expect(page).toHaveURL(/\/cook/);
  await page.waitForTimeout(700);
  await expect(sheet(page)).toHaveCount(0);
  await page.evaluate(() => (location.hash = '#/'));
  await expect(sheet(page)).toBeVisible();
});

test('the app version on "Einstellungen" opens the list; text stays where it was', async ({ page }) => {
  await page.goto('./#/settings');
  const link = page.getByRole('link', { name: /^App-Stand .*Zeigt, was neu in reciP ist$/ });
  await expect(link).toBeVisible();
  // 44 px touch target: 20 px above and below the middle of the line still hit the link
  await link.scrollIntoViewIfNeeded();
  const hits = await link.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const mid = r.top + r.height / 2;
    return [mid - 20, mid + 20].map((y) => el.contains(document.elementFromPoint(r.left + 4, y)));
  });
  expect(hits).toEqual([true, true]);
  await link.click();
  await expect(page).toHaveURL(/#\/changelog$/);
  await expect(page.getByText(latest.title).first()).toBeVisible();
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(page).toHaveURL(/#\/settings$/);
});

for (const width of [360, 412]) {
  test(`font 200 %, ${width} px: page, sheet and settings do not overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = '200%';
      });
    });
    const noOverflow = async (what: string) => {
      const [inner, scroll] = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]);
      expect(scroll, what).toBeLessThanOrEqual(inner);
    };
    await page.goto('./#/changelog');
    await expect(page.getByTestId('changelog-entry').first()).toBeVisible();
    await noOverflow('page');
    await page.goto('./#/settings');
    await expect(page.getByTestId('app-version')).toBeVisible();
    await noOverflow('settings');

    await page.goto('./#/');
    await expect.poll(() => readSeen(page)).toBe(latest.id);
    await setSeen(page, oldest.id);
    await page.reload();
    const dialog = sheet(page);
    await expect(dialog).toBeVisible();
    const widest = await dialog.evaluate((d) => Math.max(...[...d.querySelectorAll('*')].map((e) => e.getBoundingClientRect().right)));
    expect(widest).toBeLessThanOrEqual(width + 1);
    await noOverflow('sheet');
  });
}
