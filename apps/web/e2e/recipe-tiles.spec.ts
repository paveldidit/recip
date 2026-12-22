import { expect, test, type Page } from '@playwright/test';
import { ingredientsTextbox, skipOnboarding } from './helpers';

/**
 * The tiles time, diet and rating on the recipe page (decision 255): the icons keep 14 × 14 px, the three tiles stay in
 * one row at normal text size and nothing reaches out of a tile, also with long values. With 200 % they may wrap
 * but nothing runs over (decision 247).
 */

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

/** A recipe with long values: "1 Std. 10 Min." and "Pescetarisch". */
async function longRecipe(page: Page): Promise<string> {
  await page.goto('./#/');
  await page.locator('main header').first().getByRole('button', { name: 'Rezept erstellen' }).click();
  await page.getByLabel('Titel').fill('Erfundener Lachs');
  await (await ingredientsTextbox(page)).fill('200 g Lachs\n1 Zitrone');
  await page.getByRole('textbox', { name: 'Zubereitung' }).fill('Garen.');
  await page.getByLabel('Gesamtzeit', { exact: false }).first().fill('70');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  return page.url();
}

async function tiles(page: Page) {
  await expect(page.getByText('Pescetarisch', { exact: true }).first()).toBeVisible();
  return page.evaluate(() => {
    const row = [...document.querySelectorAll('main div')].find((d) => /^Zeit/.test(d.firstElementChild?.textContent ?? '') && d.children.length === 3)!;
    return [...row.children].map((tile) => {
      const t = tile.getBoundingClientRect();
      const icon = tile.querySelector('svg')!.getBoundingClientRect();
      const inner = [...tile.querySelectorAll('span')].map((s) => s.getBoundingClientRect());
      return {
        text: (tile as HTMLElement).innerText.replace(/\n/g, ' '),
        top: Math.round(t.top),
        left: t.left,
        right: t.right,
        icon: [icon.width, icon.height],
        overflow: tile.scrollWidth > tile.clientWidth,
        // content within the tile's padding box
        outside: inner.some((r) => r.left < t.left - 0.5 || r.right > t.right + 0.5),
      };
    });
  });
}

for (const width of [360, 375, 390, 412]) {
  test(`recipe tiles on ${width} px: icons 14 px, one row, nothing reaches out (decision 255)`, async ({ page }) => {
    const url = await longRecipe(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url);
    const list = await tiles(page);
    expect(list.map((t) => t.text)).toEqual(['Zeit 1 Std. 10 Min.', 'Ernährung Pescetarisch', 'Bewertung –']);
    for (const t of list) {
      expect(t.icon, t.text).toEqual([14, 14]);
      expect(t.overflow, t.text).toBe(false);
      expect(t.outside, t.text).toBe(false);
      expect(t.top, t.text).toBe(list[0]!.top);
      expect(t.left, t.text).toBeGreaterThanOrEqual(0);
      expect(t.right, t.text).toBeLessThanOrEqual(width);
    }
  });
}

for (const width of [360, 412]) {
  test(`recipe tiles at 200 % on ${width} px: they wrap, nothing runs over (decision 255)`, async ({ page }, info) => {
    test.skip(info.project.name === 'iphone', 'Safari does not pass the text size on (decision 247)');
    const url = await longRecipe(page);
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%')));
    await page.goto(url);
    const list = await tiles(page);
    for (const t of list) {
      expect(t.icon, t.text).toEqual([14, 14]);
      expect(t.overflow, t.text).toBe(false);
      expect(t.left, t.text).toBeGreaterThanOrEqual(0);
      expect(t.right, t.text).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
