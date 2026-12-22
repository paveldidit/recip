import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

// Needs the demo seed (the e2e build is made with VITE_RECIP_DEMO=1).

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

async function largeFont(page: Page, size: string) {
  await page.addInitScript((s) => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = s;
    });
  }, size);
}

async function scrollToEnd(page: Page) {
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
  }
}

/** The bottom edge of `box` is above the top edge of the fixed bar. */
async function expectAboveBar(page: Page, bottom: number, what: string) {
  const bar = (await page.locator('[data-bottom-bar]').boundingBox())!;
  expect(bottom, `${what} ends at ${bottom}, bar starts at ${bar.y}`).toBeLessThanOrEqual(bar.y);
}

async function contentEnd(page: Page): Promise<number> {
  return page.locator('[data-bottom-bar-spacer]').evaluate((el) => el.previousElementSibling!.getBoundingClientRect().bottom);
}

for (const fontSize of ['100%', '150%', '200%']) {
  test(`selection mode: the last recipe scrolls fully above the bar in every view, font ${fontSize} (F19)`, async ({ page }) => {
    await largeFont(page, fontSize);
    await page.goto('./#/?seed=14');
    await expect(page.getByText('20 Rezepte')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
    const header = page.locator('main header').first();
    for (let v = 0; v < 4; v++) {
      const view = (await header.getByRole('button', { name: /^Ansicht: / }).getAttribute('aria-label'))!;
      await scrollToEnd(page);
      const last = (await page.getByRole('checkbox').last().boundingBox())!;
      await expectAboveBar(page, last.y + last.height, `${view}: last recipe`);
      await expectAboveBar(page, await contentEnd(page), `${view}: list`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await header.getByRole('button', { name: /^Ansicht: / }).click();
    }
  });

  test(`recipe page: the last step scrolls fully above „Jetzt kochen“, font ${fontSize} (F19)`, async ({ page }) => {
    await largeFont(page, fontSize);
    const steps = Array.from({ length: 8 }, (_, i) => `Schritt Nummer ${i + 1}: alles gut verrühren und kurz ruhen lassen.`).join('\n');
    await createRecipe(page, { title: 'Leistentest', ingredients: '1 Zwiebel\n2 Möhren', steps });
    await expect(page.getByRole('link', { name: 'Jetzt kochen' })).toBeVisible();
    await scrollToEnd(page);
    const last = (await page.getByText('Schritt Nummer 8:').boundingBox())!;
    await expectAboveBar(page, last.y + last.height, 'last step');
    await expectAboveBar(page, await contentEnd(page), 'page content');
  });
}
