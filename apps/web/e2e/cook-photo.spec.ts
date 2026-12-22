import { expect, test, type Page } from '@playwright/test';
import { addStepPhoto, createRecipe, drawPng, skipOnboarding } from './helpers';

/**
 * Cooking mode (F23, decision 215): text, timer buttons and all ingredients of the step are visible
 * without scrolling; the photo takes the room left, or becomes a thumbnail. Runs in both projects
 * (Pixel 7 and iPhone viewport).
 */

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
});

async function largeFont(page: Page, size: string) {
  await page.addInitScript((s) => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = s;
    });
  }, size);
}

const LONG_STEP =
  'Zwiebel, Knoblauch und Paprika in Öl anbraten, dann Tomaten und Zucchini dazugeben und 10 Minuten schmoren.';

async function cookRecipeWithPhoto(page: Page, steps: string) {
  await createRecipe(page, {
    title: 'Gemüsepfanne',
    ingredients: '1 Zwiebel\n2 Knoblauchzehen\n1 Paprika\n2 EL Öl\n400 g Tomaten\n1 Zucchini',
    steps,
  });
  await addStepPhoto(page, 1, await drawPng(page, { width: 640, height: 480, photos: [{ y: 0, h: 480, seed: 1 }] }));
  await page.getByRole('link', { name: 'Jetzt kochen' }).click();
  await expect(page).toHaveURL(/\/cook/);
}

/** The step area does not scroll (all content fits). */
async function stepAreaFits(page: Page) {
  return page
    .locator('main > div.overflow-y-auto')
    .evaluate((el) => el.scrollHeight <= el.clientHeight + 1);
}

for (const fontSize of ['100%', '150%', '200%']) {
  test(`step with six ingredients: text, last ingredient and „Weiter“ fit, font ${fontSize} (F23)`, async ({ page }) => {
    await largeFont(page, fontSize);
    await cookRecipeWithPhoto(page, `${LONG_STEP}\n\nAlles abschmecken.`);
    const ingredients = page.getByRole('region', { name: 'Dafür brauchst du' });
    await expect(ingredients.getByRole('listitem')).toHaveCount(6);
    const photo = page.getByRole('button', { name: 'Foto groß zeigen' });
    await expect(photo).toBeVisible();

    if (await stepAreaFits(page)) {
      // nothing to scroll: everything is on the screen at once
      await expect(ingredients.getByRole('listitem').last()).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: 'Timer 10 Minuten starten' })).toBeInViewport({ ratio: 1 });
    } else {
      // even without a photo the content is higher than the screen: scrolling as fallback, photo as thumbnail
      // (only allowed with large text or the smaller iPhone screen; on the Pixel 7 with normal text it fits)
      expect(fontSize !== '100%' || test.info().project.name !== 'pixel').toBe(true);
      await expect(page.getByTestId('cook-photo-thumb')).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Weiter' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByText(LONG_STEP)).toBeInViewport();

    // tap on the photo: full screen, close goes back to the step
    await photo.click();
    const viewer = page.getByRole('dialog', { name: 'Foto von Schritt 1' });
    await expect(viewer.locator('img')).toBeVisible();
    await viewer.getByRole('button', { name: 'Foto schließen' }).click();
    await expect(viewer).toHaveCount(0);
    await expect(page.getByText('Schritt 1 von 2')).toBeVisible();

    // the back button closes the viewer, not the cooking mode
    await photo.click();
    await expect(viewer).toBeVisible();
    await page.goBack();
    await expect(viewer).toHaveCount(0);
    await expect(page).toHaveURL(/\/cook/);
    await expect(page.getByText('Schritt 1 von 2')).toBeVisible();
    await page.getByRole('button', { name: 'Weiter' }).click();
    await expect(page.getByText('Schritt 2 von 2')).toBeVisible();
  });
}

test('short step: the photo takes the free room and is larger than the thumbnail (F23)', async ({ page }) => {
  await cookRecipeWithPhoto(page, 'Zwiebel würfeln.\n\nAlles abschmecken.');
  const photo = page.getByTestId('cook-photo');
  await expect(photo.locator('img')).toBeVisible();
  await expect(page.getByTestId('cook-photo-thumb')).toHaveCount(0);
  const box = (await photo.boundingBox())!;
  expect(box.height).toBeGreaterThan(200);
  expect(box.width).toBeGreaterThan(300);
  expect(await stepAreaFits(page)).toBe(true);
  await expect(page.getByRole('button', { name: 'Weiter' })).toBeInViewport({ ratio: 1 });
});
