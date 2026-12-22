import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('app shell: title, wordmark and the six navigation areas', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page).toHaveTitle('reciP');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  for (const label of ['Rezepte', 'Plan', 'Zufall', 'Reste', 'Einkauf', 'Mehr']) {
    await expect(nav.getByRole('link', { name: label })).toBeVisible();
  }
  await nav.getByRole('link', { name: 'Einkauf' }).click();
  await expect(page.getByRole('heading', { name: 'Einkaufsliste' })).toBeVisible();
  await nav.getByRole('link', { name: 'Mehr' }).click();
  await expect(page.getByRole('link', { name: 'Einstellungen' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('first start shows the onboarding', async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto('http://localhost:4173/');
  await expect(page).toHaveURL(/#\/welcome/);
  await ctx.close();
});

test('manual recipe → detail → servings scaling → shopping list (combined) → check off', async ({ page }) => {
  await createRecipe(page, {
    title: 'Testpfanne mit Zucchini',
    servings: 2,
    ingredients: 'Für die Pfanne:\n200 g Mehl\n1 Zucchini\n100 g Mehl\nSalz und Pfeffer',
    steps: 'Zucchini schneiden.\nAlles 10 Minuten braten.',
  });
  await expect(page.getByRole('heading', { name: 'Testpfanne mit Zucchini' })).toBeVisible();
  await expect(page.getByText('200 g').first()).toBeVisible();

  // double the servings → amounts scale
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await page.getByRole('button', { name: 'Portionen erhöhen' }).click();
  await expect(page.getByText('400 g').first()).toBeVisible();

  // add all (without staples) to the shopping list
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  const sheet = page.getByRole('dialog');
  // staples (flour, salt, pepper) are skipped by default → include them
  await sheet.getByRole('switch').uncheck({ force: true });
  await sheet.getByRole('button', { name: 'Alle' }).click();
  await sheet.getByRole('button', { name: /Zutat(en)? hinzufügen/ }).click();
  await page.goto('./#/shopping');
  // 400 g + 200 g Mehl (from 2 records) are shown as one row: 600 g
  await expect(page.getByText('600 g')).toBeVisible();
  await expect(page.getByText(/4 offen · 0 erledigt/)).toBeVisible();
  await page.getByText('Zucchini', { exact: true }).click();
  await expect(page.getByText(/3 offen · 1 erledigt/)).toBeVisible();
});

test('cooking mode offers a timer for durations in a step', async ({ page }) => {
  await createRecipe(page, { title: 'Timertest', ingredients: '1 Zwiebel', steps: 'Zwiebel 10 Minuten köcheln lassen.' });
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page).toHaveURL(/\/cook/);
  const timer = page.getByRole('button', { name: /Timer .*10 Minuten.* starten/ });
  await expect(timer).toBeVisible();
  await timer.click();
  await expect(page.getByText(/(09|10):\d\d/).first()).toBeVisible();

  // leaving the cooking mode (back gesture) keeps the timer: it shows in the bar on every page (U3)
  await page.goBack();
  const bar = page.getByRole('complementary', { name: 'Laufende Timer' });
  await expect(bar).toBeVisible();
  await expect(bar.getByRole('timer')).toHaveText(/(09|10):\d\d/);
  await page.goto('./#/shopping');
  await expect(bar).toBeVisible();
  await bar.getByRole('link', { name: 'Kochmodus „Timertest“ öffnen' }).click();
  await expect(page).toHaveURL(/\/cook/);
  await expect(page.getByRole('timer')).toHaveText(/(09|10):\d\d/);

  // in the first step the back arrow leads to the recipe; the timer keeps running (F18, decision 70)
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/\/cook/);
  await page.getByRole('button', { name: 'Zurück zum Rezept' }).click();
  await expect(page).toHaveURL(/\/recipes\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Timertest' })).toBeVisible();
  await expect(bar.getByRole('timer')).toHaveText(/(09|10):\d\d/);
});

test('works offline after the first visit (service worker)', async ({ page, context }) => {
  await page.goto('./');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker?.ready));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await page.goto('./#/shopping');
  await page.getByPlaceholder(/Mehl/).fill('Spülmittel');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Spülmittel')).toBeVisible();
  await context.setOffline(false);
});

test('a finished timer keeps ringing every few seconds until it is dismissed (U41)', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { rings: number };
    w.rings = 0;
    Object.defineProperty(navigator, 'vibrate', { value: () => ((w.rings += 1), true) });
  });
  await page.clock.install();
  await createRecipe(page, { title: 'Klingeltest', ingredients: '1 Ei', steps: 'Ei 1 Minute kochen.' });
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await page.getByRole('button', { name: 'Timer 1 Minute starten' }).click();
  await page.clock.runFor(61_000);
  await expect.poll(() => page.evaluate(() => (window as unknown as { rings: number }).rings)).toBe(1);
  await page.clock.runFor(11_000);
  await expect.poll(() => page.evaluate(() => (window as unknown as { rings: number }).rings)).toBeGreaterThanOrEqual(3);
  // after two minutes it stops
  await page.clock.runFor(130_000);
  const rings = await page.evaluate(() => (window as unknown as { rings: number }).rings);
  await page.clock.runFor(20_000);
  expect(await page.evaluate(() => (window as unknown as { rings: number }).rings)).toBe(rings);
});
