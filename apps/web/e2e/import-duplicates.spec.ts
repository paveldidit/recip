import { expect, test, type Page } from '@playwright/test';
import { configureWorker, skipOnboarding } from './helpers';

/**
 * Importing a recipe again (F13, decisions 196–197): only a finished recipe gives a warning, at the top,
 * with "Überschreiben" and "Verwerfen"; an unfinished import is replaced without asking. Only invented
 * recipes and placeholder addresses.
 */

const WORKER = 'https://worker.test/';
const PAGE = 'https://app.kptncook.com/de/recipes/invented-bowl/invented-uid';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

type Fake = { title: string; steps: string[]; sourceUrl?: string };

/** Fakes the import service; `answer(link)` gives the recipe the page of `link` contains. */
async function fakeWorker(page: Page, answer: (link: string) => Fake) {
  await page.route(`${WORKER}**`, async (route) => {
    const url = new URL(route.request().url());
    const body = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (url.pathname === '/health') return body({ ok: true });
    if (url.pathname === '/ai/capabilities') return body({ ok: true, capabilities: [] });
    if (url.pathname === '/import') {
      const { url: link } = route.request().postDataJSON() as { url: string };
      const r = answer(link);
      return body({ ok: true, recipe: { ingredients: [{ text: '200 g rote Linsen' }, { text: '1 Zwiebel' }], extractor: 'test', sourceUrl: link, ...r } });
    }
    return route.fulfill({ status: 404 });
  });
  await configureWorker(page);
}

/** The recipes in the local database (not deleted), with id, title, steps and inbox flag. */
function storedRecipes(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ id: string; title: string; steps: string[]; inbox?: boolean }[]>((resolve, reject) => {
        const req = indexedDB.open('recip');
        req.onsuccess = () => {
          const dbh = req.result;
          const all = dbh.transaction('recipes').objectStore('recipes').getAll();
          all.onsuccess = () => {
            resolve((all.result as { id: string; title: string; steps: string[]; inbox?: boolean; deleted?: boolean }[]).filter((r) => !r.deleted));
            dbh.close();
          };
          all.onerror = () => reject(all.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
}

async function importLink(page: Page, link: string) {
  // a full load: leaving the review editor by a bare hash change would be held by its leave question
  await page.goto(`./?load=${Date.now()}#/import/url`);
  await page.getByLabel('Link zum Rezept').fill(link);
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
}

/** Imports `link` and takes the recipe over in the review ("Übernehmen"): a finished recipe. Returns its id. */
async function importAndAccept(page: Page, link: string): Promise<string> {
  await importLink(page, link);
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1$/);
  const id = /recipes\/([0-9a-f-]+)\/edit/.exec(page.url())![1]!;
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.waitForURL(new RegExp(`#/recipes/${id}$`));
  return id;
}

test('a finished recipe: warning at the top, "Verwerfen" changes nothing, "Überschreiben" replaces it', async ({ page }) => {
  let steps = ['Linsen kochen.'];
  await fakeWorker(page, () => ({ title: 'Erfundene Linsensuppe', steps, sourceUrl: 'https://example.org/linsensuppe' }));
  const id = await importAndAccept(page, 'https://example.org/linsensuppe');

  await importLink(page, 'https://example.org/linsensuppe?utm_source=chat');
  const warning = page.getByRole('alert').filter({ hasText: 'Schon in deinen Rezepten' });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('„Erfundene Linsensuppe“ gibt es schon. Überschreiben ersetzt Zutaten, Schritte und Bilder.');
  await expect(warning).toBeInViewport();
  // right below the link field, above the screenshot section
  const shots = page.getByRole('button', { name: 'Screenshots hinzufügen' });
  expect((await warning.boundingBox())!.y).toBeLessThan((await shots.boundingBox())!.y);
  await expect(page.getByRole('button', { name: 'Trotzdem importieren' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Rezept öffnen' })).toHaveCount(0);

  await warning.getByRole('button', { name: 'Verwerfen' }).click();
  await expect(page).toHaveURL(/#\/import$/);
  expect(await storedRecipes(page)).toMatchObject([{ id, steps: ['Linsen kochen.'] }]);

  // the page has new steps now: "Überschreiben" puts them into the same recipe, back to "Neu importiert"
  steps = ['Linsen waschen.', 'Linsen 20 Minuten kochen.'];
  await importLink(page, 'https://example.org/linsensuppe');
  await page.getByRole('alert').filter({ hasText: 'Schon in deinen Rezepten' }).getByRole('button', { name: 'Überschreiben' }).click();
  await expect(page).toHaveURL(new RegExp(`#/recipes/${id}/edit\\?review=1$`));
  await expect(page.getByRole('textbox', { name: 'Zubereitung' })).toHaveValue(/Linsen waschen\.[\s\S]*Linsen 20 Minuten kochen\./);
  const after = await storedRecipes(page);
  expect(after).toHaveLength(1);
  expect(after[0]).toMatchObject({ id, inbox: true, steps });
});

test('an unfinished import: no warning, the new import replaces it', async ({ page }) => {
  await fakeWorker(page, () => ({ title: 'Erfundener Eintopf', steps: ['Alles kochen.'], sourceUrl: 'https://example.org/eintopf' }));
  await importLink(page, 'https://example.org/eintopf');
  await page.waitForURL(/edit\?review=1$/);
  const id = /recipes\/([0-9a-f-]+)\/edit/.exec(page.url())![1]!;

  // not taken over: it waits under "Neu importiert"
  await importLink(page, 'https://example.org/eintopf');
  await expect(page).toHaveURL(new RegExp(`#/recipes/${id}/edit\\?review=1$`));
  await expect(page.getByText('Schon in deinen Rezepten')).toHaveCount(0);
  expect(await storedRecipes(page)).toMatchObject([{ id, inbox: true }]);
});

test('another KptnCook short link of the same recipe is found through the page address', async ({ page }) => {
  // each share makes a new short link; the import service answers with the address of the recipe page
  await fakeWorker(page, (link) => ({
    title: link.endsWith('invented-1') ? 'Erfundene Ofenbowl' : 'Ofenbowl mit Linsen',
    steps: ['Ofen vorheizen.', 'Backen.'],
    sourceUrl: `${PAGE}?_branch_match_id=${link.slice(-1)}`,
  }));
  const id = await importAndAccept(page, 'https://mobile.kptncook.com/r/invented-1');

  await importLink(page, 'https://mobile.kptncook.com/r/invented-2');
  const warning = page.getByRole('alert').filter({ hasText: 'Schon in deinen Rezepten' });
  await expect(warning).toContainText('„Erfundene Ofenbowl“ gibt es schon.');
  await warning.getByRole('button', { name: 'Überschreiben' }).click();
  await expect(page).toHaveURL(new RegExp(`#/recipes/${id}/edit\\?review=1$`));
  expect(await storedRecipes(page)).toMatchObject([{ id, title: 'Ofenbowl mit Linsen' }]);
});
