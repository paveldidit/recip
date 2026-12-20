import { expect, test, type Locator } from '@playwright/test';
import { addShoppingItems, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

const ITEMS = ['Milch', '2 Zwiebeln', 'Spülmittel', '200 g Mehl'];

/** A touch swipe to the left as the phone sends it: pointer events only, no click afterwards. */
async function swipeLeft(row: Locator) {
  const box = (await row.boundingBox())!;
  const x = box.x + box.width - 20;
  const ev = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientY: box.y + box.height / 2 };
  await row.dispatchEvent('pointerdown', { ...ev, clientX: x });
  for (const dx of [20, 40, 60, 80]) await row.dispatchEvent('pointermove', { ...ev, clientX: x - dx });
  await row.dispatchEvent('pointerup', { ...ev, clientX: x - 80 });
}

test('ticks show at once, stay in place, then move down together under a collapsed "Erledigt (3)" (decision 233)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const headings = page.locator('main h2');
  const before = await headings.allTextContents();
  for (const name of [/Milch/, /Zwiebeln/, /Spülmittel/]) {
    const box = page.getByRole('checkbox', { name });
    await box.click();
    await expect(box).toHaveAttribute('aria-checked', 'true', { timeout: 500 });
  }
  const lastTap = Date.now();
  await expect(page.getByText('1 offen · 3 erledigt')).toBeVisible();
  await expect(headings).toHaveText(before);
  await page.waitForTimeout(2500 - (Date.now() - lastTap));
  await expect(headings).toHaveText(before);
  await expect(page.getByRole('checkbox')).toHaveCount(4);

  await expect(page.getByRole('heading', { name: 'Erledigt (3)' })).toBeVisible({ timeout: 4000 });
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: /Mehl/ })).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('button', { name: 'Erledigte zeigen' })).toHaveAttribute('aria-expanded', 'false');
});

test('"Erledigt" opens, a tap brings an entry back, and the phone remembers the section open (decision 233)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  await page.getByRole('checkbox', { name: /Milch/ }).click();
  await page.getByRole('checkbox', { name: /Spülmittel/ }).click();
  const toggle = page.getByRole('button', { name: 'Erledigte zeigen' });
  await expect(toggle).toBeVisible({ timeout: 5000 });
  await toggle.click();
  const close = page.getByRole('button', { name: 'Erledigte ausblenden' });
  await expect(close).toHaveAttribute('aria-expanded', 'true');
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  await milk.click();
  await expect(milk).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('heading', { name: 'Erledigt (1)' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Erledigte ausblenden' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Spülmittel/ })).toHaveAttribute('aria-checked', 'true');
});

test('a tap on a ticked entry that has not moved yet unticks it in place (decision 233)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const headings = page.locator('main h2');
  const before = await headings.allTextContents();
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await soap.click();
  await expect(soap).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(400);
  await soap.click();
  await expect(soap).toHaveAttribute('aria-checked', 'false');
  await page.waitForTimeout(3500);
  await expect(headings).toHaveText(before);
});

test('swipe to delete and "Rückgängig" still work (decision 19)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await swipeLeft(soap);
  await page.getByRole('listitem').filter({ has: soap }).getByRole('button', { name: 'Eintrag löschen' }).click();
  await expect(page.getByText('„Spülmittel“ entfernt')).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('checkbox', { name: /Spülmittel/ })).toBeVisible();
});

test('a double tap leaves the entry ticked (decision 232)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  await milk.dblclick();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  await page.waitForTimeout(500);
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText(/3 offen · 1 erledigt/)).toBeVisible();
});

test('a tap with a small sideways movement ticks, and the next tap is not swallowed (decision 232)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  const box = (await milk.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 6, y, { steps: 2 });
  await page.mouse.move(x + 12, y, { steps: 2 });
  await page.mouse.up();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
  const soap = page.getByRole('checkbox', { name: /Spülmittel/ });
  await soap.click();
  await expect(soap).toHaveAttribute('aria-checked', 'true');
});

test('after a swipe that sends no click the next tap still ticks (decision 232)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  const milk = page.getByRole('checkbox', { name: /Milch/ });
  const deleteButton = page.getByRole('listitem').filter({ has: milk }).getByRole('button', { name: 'Eintrag löschen' });
  await swipeLeft(milk);
  await expect(deleteButton).toHaveAttribute('tabindex', '0');
  // the first tap closes the revealed delete button, the second ticks
  await milk.click();
  await expect(deleteButton).toHaveAttribute('tabindex', '-1');
  await milk.click();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
});

test('compact rows are still at least 44 px high, also the "Erledigt" toggle (decision 234)', async ({ page }) => {
  await addShoppingItems(page, ITEMS);
  for (const row of await page.getByRole('checkbox').all()) {
    const h = (await row.boundingBox())!.height;
    expect(h).toBeGreaterThanOrEqual(44);
    expect(h).toBeLessThan(56);
  }
  await expect(page.locator('main h2').first()).toHaveText(/^[A-ZÄÖÜ][a-zäöüß& ,]+ · 1$/);
  await page.getByRole('checkbox', { name: /Milch/ }).click();
  const toggle = page.getByRole('button', { name: 'Erledigte zeigen' });
  await expect(toggle).toBeVisible({ timeout: 5000 });
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
