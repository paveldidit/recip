import { expect, test } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('app shell: title, wordmark and the five navigation areas', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page).toHaveTitle('reciP');
  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  for (const label of ['Rezepte', 'Zufall', 'Reste', 'Einkauf', 'Mehr']) {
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
