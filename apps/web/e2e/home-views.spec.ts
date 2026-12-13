import { expect, test } from '@playwright/test';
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
