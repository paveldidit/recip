import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('colour scheme and light/dark are chosen per device and kept after a reload', async ({ page }) => {
  await page.goto('./#/settings/display');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-color-theme', 'forest');

  await page.getByRole('radio', { name: 'Himbeere' }).click();
  await expect(html).toHaveAttribute('data-color-theme', 'raspberry');
  await expect(page.getByRole('radio', { name: 'Himbeere' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // the dark variant of the chosen scheme is applied (background token + status bar)
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--recip-bg').trim());
  expect(bg).toBe('#22161D');
  await page.reload();
  await expect(html).toHaveAttribute('data-color-theme', 'raspberry');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#22161D');
});

test('the manifest link points at the variant of the chosen scheme and mode (decision 235)', async ({ page, request }) => {
  await page.addInitScript(() => {
    localStorage.setItem('recip.colorScheme', 'raspberry');
    localStorage.setItem('recip.theme', 'dark');
  });
  await page.goto('./');
  const link = page.locator('link[rel="manifest"]');
  await expect(link).toHaveAttribute('href', /\/manifest-raspberry-dark\.webmanifest$/);
  expect(await page.locator('link[rel="manifest"]').count()).toBe(1);

  const href = (await link.getAttribute('href'))!;
  const res = await request.get(new URL(href, page.url()).href);
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as { theme_color: string; background_color: string; id: string };
  expect(manifest.theme_color).toBe('#22161D');
  expect(manifest.background_color).toBe('#22161D');
  const standard = (await (await request.get(new URL('manifest.webmanifest', page.url()).href)).json()) as { id: string };
  expect(manifest.id).toBe(standard.id);

  // switching in the settings changes the link right away
  await page.goto('./#/settings/display');
  await page.getByRole('radio', { name: 'Taube' }).click();
  await page.getByRole('radio', { name: 'Hell' }).click();
  await expect(link).toHaveAttribute('href', /\/manifest-dove-light\.webmanifest$/);
});

test('the build contains all 20 manifest variants', async ({ request, baseURL }) => {
  const schemes = ['forest', 'earth', 'fjord', 'graphite', 'dove', 'linen', 'raspberry', 'cobalt', 'violet', 'tangerine'];
  for (const s of schemes) {
    for (const m of ['light', 'dark']) {
      const res = await request.get(new URL(`manifest-${s}-${m}.webmanifest`, baseURL).href);
      expect(res.ok(), `${s}-${m}`).toBe(true);
    }
  }
});

test('the settings page shows the app version at the bottom, the display settings have no probe line (decision 254)', async ({ page }) => {
  await page.goto('./#/settings');
  const line = page.getByTestId('app-version');
  await expect(line).toHaveText(/^App-Stand \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}$/);
  // the last thing on the page
  const below = await line.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [...document.querySelectorAll('main *')].filter((e) => e !== el && !el.contains(e) && e.getBoundingClientRect().top > r.bottom).length;
  });
  expect(below).toBe(0);

  await page.goto('./#/more');
  await expect(page.getByRole('link', { name: /Einstellungen/ })).toBeVisible();
  await expect(page.getByText(/App-Stand/)).toHaveCount(0);

  await page.goto('./#/settings/display');
  await expect(page.getByRole('radio', { name: 'Kobalt' })).toBeVisible();
  await expect(page.getByText(/Gemeldete Balkenfarbe|App-Stand/)).toHaveCount(0);
});

test('font 200 %, 360 px: the scheme cards stand below each other and every name fits its card (decisions 270, 277)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    });
  });
  await page.goto('./#/settings/display');
  const cards = page.getByRole('radiogroup', { name: 'Farbschema' }).getByRole('radio');
  await expect(cards).toHaveCount(10);

  const check = async (selected: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), selected).toBeLessThanOrEqual(360);
    // the name (its text, not the box) stays inside the coloured preview of the card, the check mark on its corner inside the page
    const outside = await cards.evaluateAll((els) =>
      els.flatMap((el) => {
        const name = el.getAttribute('aria-label')!;
        const text = [...el.querySelectorAll('span')].find((s) => s.childElementCount === 0 && s.textContent === name)!;
        const range = document.createRange();
        range.selectNodeContents(text);
        const preview = el.firstElementChild!;
        const box = preview.getBoundingClientRect();
        const shown = range.getBoundingClientRect();
        const checks = [...el.querySelectorAll('svg')].map((s) => s.parentElement!.getBoundingClientRect());
        const bad = shown.width === 0 || shown.left < box.left || shown.right > box.right || checks.some((r) => r.width === 0 || r.right > innerWidth);
        return bad ? [name] : [];
      }),
    );
    expect(outside, selected).toEqual([]);
  };
  await check('Wald');
  const tangerine = page.getByRole('radio', { name: 'Mandarine' });
  await tangerine.click();
  await expect(tangerine).toHaveAttribute('aria-checked', 'true');
  await expect(tangerine.locator('svg')).toBeVisible();
  await check('Mandarine');
});

for (const width of [412, 360]) {
  test(`${width} px: three scheme cards per row, names whole, a chosen card on the right does not widen the page (decision 277)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('./#/settings/display');
    const cards = page.getByRole('radiogroup', { name: 'Farbschema' }).getByRole('radio');
    await expect(cards).toHaveCount(10);
    const info = await cards.evaluateAll((els) =>
      els.map((el) => {
        const name = el.getAttribute('aria-label')!;
        const text = [...el.querySelectorAll('span')].find((s) => s.childElementCount === 0 && s.textContent === name)!;
        const range = document.createRange();
        range.selectNodeContents(text);
        const box = el.getBoundingClientRect();
        const r = range.getBoundingClientRect();
        return { name, top: Math.round(box.top), oneLine: range.getClientRects().length === 1, inside: r.left >= box.left && r.right <= box.right };
      }),
    );
    expect(info.filter((x) => !x.oneLine || !x.inside)).toEqual([]);
    const rows = [...new Set(info.map((x) => x.top))].map((top) => info.filter((x) => x.top === top).length);
    expect(rows).toEqual([3, 3, 3, 1]);

    for (const name of ['Fjord', 'Leinen', 'Veilchen']) {
      const card = page.getByRole('radio', { name });
      await card.click();
      await expect(card).toHaveAttribute('aria-checked', 'true');
      expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(width);
      const check = (await card.locator('svg').locator('..').boundingBox())!;
      expect(check.x + check.width).toBeLessThanOrEqual(width);
    }
    // the keyboard focus stays visible on the chosen card
    const outline = () => page.getByRole('radio', { name: 'Veilchen' }).evaluate((el) => getComputedStyle(el).outlineWidth);
    await page.keyboard.press('Shift+Tab');
    expect(await outline()).toBe('2px');
    await page.keyboard.press('Tab');
    expect(await outline()).toBe('4px');
  });
}
