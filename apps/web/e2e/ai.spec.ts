import { expect, test, type Page } from '@playwright/test';
import { createRecipe, skipOnboarding } from './helpers';

/**
 * AI features against a simulated worker (no real AI, no network): the app must
 * show AI buttons only when the worker reports capabilities.
 */
const WORKER = 'https://worker.test/';

async function fakeWorker(page: Page, opts: { ai: boolean }) {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') {
      return body({ ok: true, capabilities: opts.ai ? ['recipe-from-images', 'fix-import', 'substitutions', 'recipes-from-leftovers', 'classify'] : [] });
    }
    if (url.pathname === '/ai/substitutions') return body({ ok: true, suggestions: ['Naturjoghurt (1:1)', 'Crème fraîche (1:1)'] });
    if (url.pathname === '/ai/recipes-from-leftovers') {
      return body({
        ok: true,
        recipes: [{ title: 'Zucchini-Omelett', ingredients: [{ text: '2 Zucchini' }, { text: '3 Eier' }], steps: ['Braten.'], extractor: 'ai-leftovers' }],
      });
    }
    return body({ ok: false, error: 'not-found' }, 404);
  });
}

async function configureWorker(page: Page) {
  await page.goto('./#/settings/worker');
  await page.getByLabel('Adresse des Import-Dienstes').fill(WORKER);
  await page.getByLabel('Schlüssel').fill('test-key');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Import-Dienst gespeichert.')).toBeVisible();
}

test.beforeEach(async ({ page }) => skipOnboarding(page));

test('no AI buttons when the worker has no AI key', async ({ page }) => {
  await fakeWorker(page, { ai: false });
  await configureWorker(page);
  await expect(page.getByText('KI-Funktionen sind nicht eingerichtet', { exact: false })).toBeVisible();
  await page.goto('./#/leftovers');
  await page.getByRole('textbox', { name: 'Zutat hinzufügen' }).fill('Zucchini');
  await page.getByRole('textbox', { name: 'Zutat hinzufügen' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Rezeptideen von der KI' })).toHaveCount(0);
});

test('AI leftover ideas and substitutions', async ({ page }) => {
  await fakeWorker(page, { ai: true });
  await configureWorker(page);
  await expect(page.getByText('KI-Funktionen sind aktiv.')).toBeVisible();

  await page.goto('./#/leftovers');
  await page.getByRole('textbox', { name: 'Zutat hinzufügen' }).fill('Zucchini');
  await page.getByRole('textbox', { name: 'Zutat hinzufügen' }).press('Enter');
  await page.getByRole('button', { name: 'Rezeptideen von der KI' }).click();
  await expect(page.getByRole('heading', { name: 'Zucchini-Omelett' })).toBeVisible();
  await page.getByRole('button', { name: 'In den Eingang' }).click();
  await expect(page.getByText('„Zucchini-Omelett“ liegt jetzt im Eingang.')).toBeVisible();

  await createRecipe(page, { title: 'Gulasch', ingredients: '200 g Schmand\n500 g Rindfleisch', steps: 'Schmoren.' });
  await page.getByRole('button', { name: 'Weitere Aktionen' }).click();
  await page.getByRole('button', { name: 'Ersatz finden' }).click();
  await page.getByRole('button', { name: 'Schmand' }).click();
  await expect(page.getByText('Naturjoghurt (1:1)')).toBeVisible();
});

test('unsaved changes ask before leaving the editor', async ({ page }) => {
  await createRecipe(page, { title: 'Linsensuppe', ingredients: '200 g Linsen', steps: 'Kochen.' });
  // the way through the ⋯ menu still works next to the visible button (U34)
  await page.getByRole('button', { name: 'Weitere Aktionen' }).click();
  await page.getByRole('dialog', { name: 'Weitere Aktionen' }).getByRole('link', { name: 'Bearbeiten' }).click();
  await page.getByLabel('Titel').fill('Rote Linsensuppe');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.getByText('Änderungen verwerfen?')).toBeVisible();
  await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
  await expect(page.getByLabel('Titel')).toHaveValue('Rote Linsensuppe');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await page.getByRole('button', { name: 'Verwerfen' }).click();
  await expect(page.getByRole('heading', { name: 'Linsensuppe', level: 1 })).toBeVisible();
});
