import { expect, test, type Page } from '@playwright/test';
import { drawPng, ingredientsTextbox, skipOnboarding } from './helpers';

/**
 * Recipe from an AI chat (decisions 223–225): copy the prompt, paste the answer, import.
 * The answer is self-written and imitates a chat reply (text around a ```json block).
 */

const ANSWER = `Gern, hier ist das Rezept für reciP:

\`\`\`json
{
  "@context": "https://schema.org",
  "@type": "Recipe",
  "name": "Linsensuppe mit Möhren",
  "recipeYield": 4,
  "totalTime": "PT40M",
  "recipeIngredient": [
    "250 g rote Linsen",
    "2 Möhren",
    "1 l Gemüsebrühe",
    "Für die Einlage:",
    "100 g Räuchertofu",
    "1 TL Kreuzkümmel",
  ],
  "recipeInstructions": [
    { "@type": "HowToStep", "text": "Die Möhren schälen und in Würfel schneiden." },
    { "@type": "HowToStep", "text": "Linsen und Möhren in der Brühe 20 Minuten köcheln lassen." },
    { "@type": "HowToStep", "text": "Den Tofu würfeln, mit Kreuzkümmel anbraten und auf die Suppe geben." }
  ]
}
\`\`\`

Guten Appetit.`;

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

async function importAnswer(page: Page) {
  // a full load: leaving the review editor by a bare hash change would be held by its leave question
  await page.goto(`./?load=${Date.now()}#/import/chat`);
  await page.getByLabel('Antwort einfügen').fill(ANSWER);
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
}

test('hub lists the chat import', async ({ page }) => {
  await page.goto('./#/import');
  await page.getByRole('link', { name: /Aus KI-Chat einfügen/ }).click();
  await page.waitForURL(/#\/import\/chat$/);
  await expect(page.getByRole('heading', { name: 'Prompt für den Chat' })).toBeVisible();
});

test('copy the prompt, paste the answer, import: editor with title, groups and steps; second import warns', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./#/import/chat');
  await page.getByRole('button', { name: 'Prompt kopieren' }).click();
  await expect(page.getByText('Kopiert', { exact: true })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^Gib das Rezept aus diesem Gespräch für die App reciP aus\./);
  expect(copied).toContain('Keine Bilder, keine Links.');

  // the field is filled from the clipboard
  await page.evaluate((text) => navigator.clipboard.writeText(text), ANSWER);
  const paste = page.getByRole('button', { name: 'Aus Zwischenablage einfügen' });
  // the button is above the field it fills (decision 263)
  expect((await paste.boundingBox())!.y).toBeLessThan((await page.getByLabel('Antwort einfügen').boundingBox())!.y);
  await paste.click();
  await expect(page.getByLabel('Antwort einfügen')).toHaveValue(ANSWER);
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();

  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1$/);
  await expect(page.getByLabel('Titel')).toHaveValue('Linsensuppe mit Möhren');
  await expect(page.getByLabel('Portionen', { exact: true })).toHaveValue('4');
  const ingredients = await ingredientsTextbox(page);
  await expect(ingredients).toHaveValue(/Für die Einlage:\n100 g Räuchertofu/);
  await expect(ingredients).toHaveValue(/^250 g rote Linsen/);
  const steps = page.getByRole('textbox', { name: 'Zubereitung' });
  await expect(steps).toHaveValue(/Die Möhren schälen/);
  await expect(steps).toHaveValue(/Den Tofu würfeln/);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  await expect(page.getByText('KI-Chat')).toBeVisible();

  await importAnswer(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Schon in deinen Rezepten' })).toBeVisible();
});

test('meal type and cuisine named in the answer are set, amounts of the step show in cooking mode (decision 282)', async ({ page }) => {
  const answer = JSON.stringify({
    '@type': 'Recipe',
    name: 'Pizzaschnecken',
    recipeYield: 2,
    recipeIngredient: ['300 g Mehl', '5 EL Olivenöl', '1 TL Salz'],
    recipeInstructions: [
      { '@type': 'HowToStep', text: '300 g Mehl, 2 EL Olivenöl und 1 TL Salz verkneten.' },
      { '@type': 'HowToStep', text: 'Mit 3 EL Olivenöl bestreichen und backen.' },
    ],
    recipeCategory: 'Snack',
    recipeCuisine: 'Sonstige',
  });
  await page.goto('./#/import/chat');
  await page.getByLabel('Antwort einfügen').fill(answer);
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+\/edit\?review=1$/);
  await expect(page.getByLabel('Landesküche')).toHaveValue('other');
  await expect(page.getByRole('group', { name: 'Gerichtart' }).locator('[aria-pressed="true"]')).toHaveText(['Snack']);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.waitForURL(/#\/recipes\/[0-9a-f-]+$/);
  await page.getByRole('link', { name: 'Jetzt kochen' }).or(page.getByRole('button', { name: 'Jetzt kochen' })).click();
  await page.waitForURL(/\/cook/);
  await expect(page.locator('main')).toContainText('2 EL');
  await expect(page.locator('main')).toContainText('von 5 EL');
});

test('an answer without a recipe says so', async ({ page }) => {
  await page.goto('./#/import/chat');
  await page.getByLabel('Antwort einfügen').fill('Kann ich dir sonst noch helfen?');
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Kein Rezept erkannt');
});

test('sharing a chat answer opens the chat import with the answer filled in', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.evaluate((text) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = 'share-target';
    form.enctype = 'multipart/form-data';
    const input = document.createElement('textarea');
    input.name = 'text';
    input.value = text;
    form.appendChild(input);
    document.body.appendChild(form);
    form.submit();
  }, ANSWER);
  await page.waitForURL(/#\/import\/chat/);
  await expect(page.getByLabel('Antwort einfügen')).toHaveValue(/"name": "Linsensuppe mit Möhren"/);
});

test('an own photo becomes the recipe photo', async ({ page }) => {
  await page.goto('./#/import/chat');
  const png = await drawPng(page, { width: 400, height: 300, photos: [{ y: 0, h: 300, seed: 3 }] });
  await page.getByTestId('chat-photo-input').setInputFiles({ name: 'suppe.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Kein Ausschnitt gewählt, das ganze Bild wird das Rezeptfoto.')).toBeVisible();
  await page.getByRole('button', { name: 'Foto entfernen' }).click();
  await expect(page.getByRole('button', { name: 'Bild wählen' })).toBeVisible();
  await page.getByTestId('chat-photo-input').setInputFiles({ name: 'suppe.png', mimeType: 'image/png', buffer: png });
  await page.getByLabel('Antwort einfügen').fill(ANSWER);
  await page.getByRole('button', { name: 'Importieren', exact: true }).click();
  await page.waitForURL(/#\/recipes\/([0-9a-f-]+)\/edit\?review=1$/);
  const id = /recipes\/([0-9a-f-]+)\/edit/.exec(page.url())![1]!;
  const image = await page.evaluate(
    (rid) =>
      new Promise<string | undefined>((resolve) => {
        const req = indexedDB.open('recip');
        req.onsuccess = () => {
          const get = req.result.transaction('recipes').objectStore('recipes').get(rid);
          get.onsuccess = () => resolve((get.result as { image?: string } | undefined)?.image);
        };
      }),
    id,
  );
  expect(image).toBeTruthy();
});

test('a link to a chat conversation is not loaded and points to the chat import', async ({ page }) => {
  let imported = false;
  await page.route('https://worker.test/**', (route) => {
    if (new URL(route.request().url()).pathname === '/import') imported = true;
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"capabilities":[]}' });
  });
  await page.goto(`./#/import/url?url=${encodeURIComponent('https://chatgpt.com/share/invented-id')}`);
  await expect(page.getByText('Link auf ein Gespräch im KI-Chat')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importieren', exact: true })).toBeDisabled();
  await page.getByRole('link', { name: '„Aus KI-Chat einfügen“ öffnen' }).click();
  await page.waitForURL(/#\/import\/chat$/);
  expect(imported).toBe(false);
});
