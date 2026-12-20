import { expect, test } from '@playwright/test';
import { addShoppingItems, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

const ITEMS = ['Milch', '2 Zwiebeln', 'Spülmittel', '200 g Mehl'];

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
  const box = (await milk.boundingBox())!;
  const y = box.y + box.height / 2;
  const x = box.x + box.width - 20;
  // a touch swipe as the phone sends it: pointer events only, no click afterwards
  const ev = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientY: y };
  await milk.dispatchEvent('pointerdown', { ...ev, clientX: x });
  for (const dx of [20, 40, 60, 80]) await milk.dispatchEvent('pointermove', { ...ev, clientX: x - dx });
  await milk.dispatchEvent('pointerup', { ...ev, clientX: x - 80 });
  await expect(page.getByRole('listitem').filter({ has: milk }).getByRole('button', { name: 'Eintrag löschen' })).toHaveAttribute('tabindex', '0');
  // the first tap closes the revealed delete button, the second ticks
  await milk.click();
  await expect(page.getByRole('listitem').filter({ has: milk }).getByRole('button', { name: 'Eintrag löschen' })).toHaveAttribute('tabindex', '-1');
  await milk.click();
  await expect(milk).toHaveAttribute('aria-checked', 'true');
});
