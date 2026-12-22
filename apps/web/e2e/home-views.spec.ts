import { expect, test, type Locator } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('"Alle auswählen" selects every recipe shown and the delete question names the number (decision 169)', async ({ page }) => {
  await createRecipe(page, { title: 'Alle Suppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await createRecipe(page, { title: 'Alle Salat', ingredients: '1 Gurke', steps: 'Schneiden.' });
  await createRecipe(page, { title: 'Alle Kuchen', ingredients: '1 Apfel', steps: 'Backen.' });
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
  await expect(page.getByText('0 ausgewählt')).toBeVisible();

  await page.getByRole('button', { name: 'Alle auswählen' }).click();
  await expect(page.getByText('3 ausgewählt')).toBeVisible();
  for (const box of await page.getByRole('checkbox').all()) await expect(box).toHaveAttribute('aria-checked', 'true');

  // when all are selected, the same button clears the selection
  await page.getByRole('button', { name: 'Keine auswählen' }).click();
  await expect(page.getByText('0 ausgewählt')).toBeVisible();
  await page.getByRole('button', { name: 'Alle auswählen' }).click();

  await page.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: '3 Rezepte löschen?' })).toBeVisible();
});

test('one button cycles grid → list → compact → text; each view renders and the choice survives a reload (decision 170)', async ({ page }) => {
  await createRecipe(page, { title: 'Ansicht Eintopf', ingredients: '1 Kartoffel', steps: 'Kochen.' });
  await page.goto('./#/');
  const header = page.locator('main header').first();
  const row = page.locator('main a[href*="/recipes/"]').filter({ hasText: 'Ansicht Eintopf' });
  const star = page.getByRole('button', { name: 'Als Favorit markieren' });
  const height = async () => Math.round((await row.boundingBox())!.height);

  // default is the list
  await expect(header.getByRole('button', { name: 'Ansicht: Liste, wechseln zu Kompakt' })).toBeVisible();
  expect(await height()).toBe(104);

  const steps: { name: string; check: (h: number) => boolean }[] = [
    { name: 'Ansicht: Kompakt, wechseln zu Nur Text', check: (h) => h === 64 },
    { name: 'Ansicht: Nur Text, wechseln zu Raster', check: (h) => h === 48 },
    { name: 'Ansicht: Raster, wechseln zu Liste', check: (h) => h > 104 },
    { name: 'Ansicht: Liste, wechseln zu Kompakt', check: (h) => h === 104 },
  ];
  for (const step of steps) {
    await header.getByRole('button', { name: /^Ansicht: / }).click();
    const button = header.getByRole('button', { name: step.name });
    await expect(button).toBeVisible();
    const box = (await button.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await expect(row).toBeVisible();
    await expect(star).toBeVisible();
    expect(step.check(await height())).toBe(true);
  }

  // text only: long press starts the selection there too, then the choice is kept after a reload
  await header.getByRole('button', { name: /^Ansicht: / }).click();
  await header.getByRole('button', { name: /^Ansicht: / }).click();
  await expect(header.getByRole('button', { name: 'Ansicht: Nur Text, wechseln zu Raster' })).toBeVisible();
  const b = (await row.boundingBox())!;
  await page.mouse.move(b.x + 40, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(page.getByText('1 ausgewählt')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Ansicht Eintopf auswählen' })).toHaveAttribute('aria-checked', 'true');

  await page.reload();
  await expect(header.getByRole('button', { name: 'Ansicht: Nur Text, wechseln zu Raster' })).toBeVisible();
  expect(await height()).toBe(48);
});

for (const fontSize of ['100%', '150%', '200%']) {
  test(`select circle is round in every view and sits left of the row outside the grid, font ${fontSize} (F11, decision 194)`, async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await createRecipe(page, { title: 'Kreis Eintopf', ingredients: '1 Kartoffel', steps: 'Kochen.' });
    await page.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = size;
      });
    }, fontSize);
    await page.goto('./#/');
    const header = page.locator('main header').first();
    await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
    const row = page.getByRole('checkbox', { name: 'Kreis Eintopf auswählen' });
    const circle = row.locator('[data-select-circle]');

    for (const view of ['Liste', 'Kompakt', 'Nur Text', 'Raster']) {
      await expect(header.getByRole('button', { name: new RegExp(`^Ansicht: ${view},`) })).toBeVisible();
      for (const checked of [false, true]) {
        const c = (await circle.boundingBox())!;
        const inner = (await circle.locator('span').first().boundingBox())!;
        expect(Math.abs(c.width - c.height), `${view} holder ${JSON.stringify(c)}`).toBeLessThanOrEqual(1);
        expect(Math.abs(inner.width - inner.height), `${view} circle ${JSON.stringify(inner)}`).toBeLessThanOrEqual(1);
        const bg = await circle.evaluate((el) => getComputedStyle(el.querySelector('span')!).backgroundColor);
        expect(bg, `${view}: opaque circle`).not.toMatch(/rgba\(.*, 0(\.\d+)?\)$|transparent/);
        if (view !== 'Raster') {
          // own column: the photo/title starts right of the circle
          const r = (await row.boundingBox())!;
          expect(c.x - r.x).toBeLessThan(8);
          const next = (await row.locator('[data-select-circle] + *').boundingBox())!;
          expect(next.x).toBeGreaterThanOrEqual(c.x + c.width);
        }
        await row.click();
        await expect(row).toHaveAttribute('aria-checked', String(!checked));
      }
      await header.getByRole('button', { name: /^Ansicht: / }).click();
    }
  });
}

test('disabled buttons in the selection bar are opaque, the bar has a solid background (F12, decision 195)', async ({ page }) => {
  await createRecipe(page, { title: 'Leiste Suppe', ingredients: '1 Zwiebel', steps: 'Kochen.' });
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
  for (const name of ['Zu Sammlung hinzufügen', 'Löschen']) {
    const button = page.getByRole('button', { name, exact: true });
    await expect(button).toBeDisabled();
    const style = await button.evaluate((el) => {
      const s = getComputedStyle(el);
      const bar = getComputedStyle(el.parentElement!);
      return { opacity: s.opacity, bg: s.backgroundColor, color: s.color, barBg: bar.backgroundColor };
    });
    expect(style.opacity, name).toBe('1');
    expect(style.bg, name).toMatch(/^rgb\(/);
    expect(style.barBg, name).toMatch(/^rgb\(/);
    expect(style.color, name).not.toBe(style.bg);
  }
});

for (const fontSize of ['100%', '200%']) {
  test(`the selection ring lies only around the photo or thumbnail, never around the text, and nothing moves, font ${fontSize} (F27, decision 217)`, async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await createRecipe(page, { title: 'Rahmen Eintopf mit langem Titel', ingredients: '1 Kartoffel', steps: 'Kochen.' });
    await page.addInitScript((size) => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = size;
      });
    }, fontSize);
    await page.goto('./#/');
    const header = page.locator('main header').first();
    await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
    const row = page.getByRole('checkbox', { name: 'Rahmen Eintopf mit langem Titel auswählen' });
    const card = row.locator('xpath=..');
    const ring = row.locator('[data-select-ring]');
    const shadow = (el: Locator) => el.evaluate((e) => getComputedStyle(e).boxShadow);
    const size = async () => {
      const b = (await card.boundingBox())!;
      return { w: Math.round(b.width), h: Math.round(b.height) };
    };

    for (const view of ['Liste', 'Kompakt', 'Nur Text', 'Raster']) {
      await expect(header.getByRole('button', { name: new RegExp(`^Ansicht: ${view},`) })).toBeVisible();
      await expect(row).toHaveAttribute('aria-checked', 'false');
      const before = await size();
      const titleBefore = (await row.locator('h3').boundingBox())!;
      await row.click();
      await expect(row).toHaveAttribute('aria-checked', 'true');
      expect(await size(), `${view}: card size unchanged`).toEqual(before);
      const title = (await row.locator('h3').boundingBox())!;
      expect(Math.round(title.x), view).toBe(Math.round(titleBefore.x));
      expect(Math.round(title.y), view).toBe(Math.round(titleBefore.y));
      expect(await shadow(card), `${view}: no ring around the whole card`).toBe('none');

      if (view === 'Nur Text') {
        await expect(ring).toHaveCount(0);
        expect(await card.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toMatch(/rgba\(.*, 0\)$|transparent/);
      } else {
        expect(await shadow(ring), `${view}: ring on the photo`).not.toBe('none');
        // the ring box is the photo box (same size as the image inside it) ...
        const r = (await ring.boundingBox())!;
        const img = (await ring.locator('> div').first().boundingBox())!;
        expect(Math.abs(r.width - img.width) + Math.abs(r.height - img.height), view).toBeLessThanOrEqual(1);
        // ... and the text lies outside it plus the 4 px ring and offset
        const clear = grid(view) ? title.y - (r.y + r.height) : title.x - (r.x + r.width);
        expect(clear, `${view}: text has room next to the ring`).toBeGreaterThanOrEqual(4);
      }
      await row.click();
      await expect(row).toHaveAttribute('aria-checked', 'false');
      if (view !== 'Nur Text') expect(await shadow(ring)).toBe('none');
      await header.getByRole('button', { name: /^Ansicht: / }).click();
    }
  });
}

const grid = (view: string) => view === 'Raster';
