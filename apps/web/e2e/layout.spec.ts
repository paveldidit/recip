import { expect, test, type Locator, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/** Large system text (Android "Schriftgröße" at maximum) on a 360 px phone and an iPhone SE (U21). */
const screens = [
  { name: '360 px', width: 360, height: 740 },
  { name: 'iPhone SE', width: 375, height: 667 },
];

/** Nothing is wider than the screen (a wider page also moves fixed bars off the screen on phones). */
async function noSideways(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function inViewport(page: Page, el: Locator) {
  const box = await el.boundingBox();
  const vp = page.viewportSize()!;
  expect(box, 'element is rendered').not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
}

for (const s of screens) {
  test(`large text on ${s.name}: buttons and timers stay on screen (U21)`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await skipOnboarding(page);
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = '150%';
      });
    });
    await createRecipe(page, {
      title: 'Kürbissuppe mit Ingwer',
      ingredients: '1 Hokkaido-Kürbis\n1 Zwiebel\n1 Stück Ingwer',
      steps: 'Kürbis würfeln und 20 Minuten kochen.\nZwiebel 10 Minuten anbraten.',
    });
    const id = page.url().split('/recipes/')[1]!.split(/[/?]/)[0]!;

    // all five items of the bottom bar fit, each with its word (U33)
    await page.goto('./#/shopping');
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
    for (const word of ['Rezepte', 'Zufall', 'Reste', 'Einkauf', 'Mehr']) {
      const link = nav.getByRole('link', { name: word });
      await expect(link).toContainText(word);
      await inViewport(page, link);
    }

    await noSideways(page);
    await page.goto(`./#/recipes/${id}/edit`);
    await expect(page.getByRole('heading', { name: 'Rezept bearbeiten' })).toBeVisible();
    await noSideways(page);
    await inViewport(page, page.getByRole('button', { name: 'Speichern' }));
    await inViewport(page, page.getByRole('button', { name: 'Abbrechen' }));

    // two timers running in cook mode: both tiles and "Weiter" are visible
    await page.evaluate((recipeId) => {
      const now = Date.now();
      const timer = (i: number, min: number) => ({
        id: `${now}-${i}`, label: `${min} min`, step: i, durationMs: min * 60_000, state: 'running',
        endsAt: now + min * 60_000, remainingMs: min * 60_000, recipeId, recipeTitle: 'Kürbissuppe mit Ingwer',
      });
      localStorage.setItem('recip.timers', JSON.stringify([timer(0, 20), timer(1, 10)]));
    }, id);
    await page.goto(`./#/recipes/${id}/cook`);
    await page.reload();
    const tiles = page.getByRole('timer');
    await expect(tiles).toHaveCount(2);
    for (const button of await page.getByRole('button', { name: 'Timer entfernen' }).all()) await inViewport(page, button);
    await inViewport(page, page.getByRole('button', { name: 'Weiter' }));
    await noSideways(page);
  });
}
