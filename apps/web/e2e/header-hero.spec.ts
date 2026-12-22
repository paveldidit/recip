import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

/** Vertical middle of the back button and of the first line of the page title (F8). */
async function headerMiddles(page: Page) {
  return page.evaluate(() => {
    const header = document.querySelector('main header')!;
    const button = header.querySelector('button')!.getBoundingClientRect();
    const h1 = header.querySelector('h1')!;
    const range = document.createRange();
    range.selectNodeContents(h1);
    const firstLine = range.getClientRects()[0]!;
    return {
      button: button.top + button.height / 2,
      line: firstLine.top + firstLine.height / 2,
      lines: Math.round(
        h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight),
      ),
    };
  });
}

const headerPages = ['./#/import/url', './#/settings', './#/settings/display', './#/trash'];

for (const fontSize of ['100%', '150%', '200%']) {
  test(`page title sits on the middle of the back button, font ${fontSize} (F8)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = size;
      });
    }, fontSize);
    for (const path of headerPages) {
      await page.goto(path);
      await expect(page.locator('main header h1')).toBeVisible();
      const m = await headerMiddles(page);
      expect(Math.abs(m.button - m.line), `${path}: ${JSON.stringify(m)}`).toBeLessThanOrEqual(2);
    }
  });
}

test('a title over two lines keeps its first line on the back button (F8)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '150%';
    });
  });
  await page.goto('./#/import/url');
  await expect(page.locator('main header h1')).toBeVisible();
  const m = await headerMiddles(page);
  expect(m.lines).toBeGreaterThanOrEqual(2);
  expect(Math.abs(m.button - m.line)).toBeLessThanOrEqual(2);
});

test('recipe photo goes from edge to edge and its buttons work (F9)', async ({ page }) => {
  await createRecipe(page, {
    title: 'Linsensalat',
    ingredients: '200 g Linsen',
    steps: 'Linsen kochen.',
  });
  const photo = page.getByTestId('recipe-hero');
  const box = (await photo.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x).toBe(0);
  expect(Math.round(box.width)).toBe(vp.width);
  expect(box.y).toBe(0);
  expect(Math.round(box.height)).toBe(Math.round((vp.width * 3) / 4));
  const radius = await photo.evaluate((el) => {
    const s = getComputedStyle(el);
    return { tl: s.borderTopLeftRadius, bl: s.borderBottomLeftRadius };
  });
  expect(radius.tl).toBe('0px');
  expect(radius.bl).toBe('28px');

  for (const name of ['Zurück', 'Teilen', 'Weitere Aktionen']) {
    const b = photo.getByRole('button', { name, exact: true });
    await expect(b).toBeVisible();
    const bb = (await b.boundingBox())!;
    expect(bb.y).toBeGreaterThanOrEqual(8);
    expect(bb.width).toBeGreaterThanOrEqual(44);
  }
  await photo.getByRole('button', { name: 'Als Favorit markieren' }).click();
  await expect(photo.getByRole('button', { name: 'Favorit entfernen' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await photo.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await photo.getByRole('button', { name: 'Zurück', exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test('recipe photo stays inside 672 px on a wide screen (F9)', async ({ page }) => {
  await createRecipe(page, {
    title: 'Linsensalat',
    ingredients: '200 g Linsen',
    steps: 'Linsen kochen.',
  });
  await page.setViewportSize({ width: 1200, height: 900 });
  const box = (await page.getByTestId('recipe-hero').boundingBox())!;
  expect(Math.round(box.width)).toBe(672);
  expect(Math.round(box.x)).toBe((1200 - 672) / 2);
});
