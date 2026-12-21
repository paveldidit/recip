import { expect, test } from '@playwright/test';
import { skipOnboarding } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

test('colour scheme and light/dark are chosen per device and kept after a reload', async ({ page }) => {
  await page.goto('./#/settings/display');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-color-theme', 'forest');

  await page.getByRole('radio', { name: 'Himbeere' }).click();
  await expect(html).toHaveAttribute('data-color-theme', 'raspberry');
  await expect(page.getByRole('radio', { name: 'Himbeere' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Dunkel' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // the dark variant of the chosen scheme is applied (background token + status bar)
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--recip-bg').trim());
  expect(bg).toBe('#22161D');
  await page.reload();
  await expect(html).toHaveAttribute('data-color-theme', 'raspberry');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#22161D');
});

test('the manifest link points at the variant of the chosen scheme and mode (decision 235)', async ({ page, request }) => {
  await page.addInitScript(() => {
    localStorage.setItem('recip.colorScheme', 'raspberry');
    localStorage.setItem('recip.theme', 'dark');
  });
  await page.goto('./');
  const link = page.locator('link[rel="manifest"]');
  await expect(link).toHaveAttribute('href', /\/manifest-raspberry-dark\.webmanifest$/);
  expect(await page.locator('link[rel="manifest"]').count()).toBe(1);

  const href = (await link.getAttribute('href'))!;
  const res = await request.get(new URL(href, page.url()).href);
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as { theme_color: string; background_color: string; id: string };
  expect(manifest.theme_color).toBe('#22161D');
  expect(manifest.background_color).toBe('#22161D');
  const standard = (await (await request.get(new URL('manifest.webmanifest', page.url()).href)).json()) as { id: string };
  expect(manifest.id).toBe(standard.id);

  // switching in the settings changes the link right away
  await page.goto('./#/settings/display');
  await page.getByRole('radio', { name: 'Taube' }).click();
  await page.getByRole('radio', { name: 'Hell' }).click();
  await expect(link).toHaveAttribute('href', /\/manifest-dove-light\.webmanifest$/);
});

test('the build contains all 12 manifest variants', async ({ request, baseURL }) => {
  const schemes = ['forest', 'earth', 'graphite', 'dove', 'raspberry', 'cobalt'];
  for (const s of schemes) {
    for (const m of ['light', 'dark']) {
      const res = await request.get(new URL(`manifest-${s}-${m}.webmanifest`, baseURL).href);
      expect(res.ok(), `${s}-${m}`).toBe(true);
    }
  }
});

test('the bar colour probe reports file, theme_color and build time in the installed app on Android (decision 246)', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'Android only');
  await page.addInitScript(() => {
    localStorage.setItem('recip.colorScheme', 'cobalt');
    localStorage.setItem('recip.theme', 'dark');
    // Playwright cannot emulate display-mode: standalone, so only that media query is answered here
    const original = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q === '(display-mode: standalone)' ? ({ ...original(q), matches: true, media: q } as MediaQueryList) : original(q));
  });
  await page.goto('./#/settings/display');
  const probe = page.getByTestId('navbar-probe');
  await expect(probe).toContainText('Gemeldete Balkenfarbe: #121830 (manifest-cobalt-dark.webmanifest)');
  await expect(probe).toContainText(/App-Stand \d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/);
  await expect(probe).not.toContainText('Statusleiste');

  await page.getByRole('radio', { name: 'Hell' }).click();
  await expect(probe).toContainText('Gemeldete Balkenfarbe: #F7F9FF (manifest-cobalt-light.webmanifest)');
});

test('the bar colour probe is not shown in a browser tab', async ({ page }) => {
  await page.goto('./#/settings/display');
  await expect(page.getByRole('radio', { name: 'Kobalt' })).toBeVisible();
  await expect(page.getByTestId('navbar-probe')).toHaveCount(0);
});
