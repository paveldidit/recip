import { expect, test, type Locator, type Page } from '@playwright/test';
import { addStepPhoto, createRecipe, drawPng, ingredientsTextbox, skipOnboarding } from './helpers';

/**
 * Large system text (Android "Schriftgröße", U21). Since decision 247 Chrome on Android passes the phone's text size
 * to the page (`<meta name="text-scale">`): 1rem grows with it, up to 200 % at the largest setting. The tests
 * emulate that with the font size of the root element.
 */
const screens = [
  { name: '360 px', width: 360, height: 740 },
  { name: 'iPhone SE', width: 375, height: 667 },
];

/**
 * Nothing is wider than the screen (a wider page also moves fixed bars off the screen on phones). With phone
 * emulation the browser widens the layout to the widest content (innerWidth grows), so compare with the screen.
 */
async function noSideways(page: Page, where = '') {
  const vw = page.viewportSize()!.width;
  const [inner, scroll] = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]);
  // soft: a failure does not hide the places checked after it
  expect.soft(inner, `layout width ${where}`).toBe(vw);
  expect.soft(scroll, `page width ${where}`).toBeLessThanOrEqual(vw);
}

async function largeFont(page: Page, size: string) {
  await page.addInitScript((s) => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = s;
    });
  }, size);
}

async function inViewport(page: Page, el: Locator) {
  const box = await el.boundingBox();
  const vp = page.viewportSize()!;
  expect(box, 'element is rendered').not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 1);
}

for (const s of screens) for (const font of ['150%', '200%']) {
  test(`large text ${font} on ${s.name}: buttons and timers stay on screen (U21, decision 247)`, async ({ page }, info) => {
    test.skip(font === '200%' && info.project.name === 'iphone', 'Safari does not pass the text size on (decision 247)');
    await page.setViewportSize({ width: s.width, height: s.height });
    await skipOnboarding(page);
    await largeFont(page, font);
    await createRecipe(page, {
      title: 'Kürbissuppe mit Ingwer',
      ingredients: '1 Hokkaido-Kürbis\n1 Zwiebel\n1 Stück Ingwer',
      steps: 'Kürbis würfeln und 20 Minuten kochen.\nZwiebel 10 Minuten anbraten.',
    });
    const id = page.url().split('/recipes/')[1]!.split(/[/?]/)[0]!;

    // all six items of the bottom bar fit, each with its word (U33, decision 264)
    await page.goto('./#/shopping');
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
    for (const word of ['Rezepte', 'Plan', 'Zufall', 'Reste', 'Einkauf', 'Mehr']) {
      const link = nav.getByRole('link', { name: word });
      await expect(link).toContainText(word);
      await inViewport(page, link);
      // the word is not cut off ("…")
      expect(await link.locator('span').evaluate((el) => el.scrollWidth <= el.clientWidth), `${word} fits`).toBe(true);
    }

    // the meal plan: nothing sideways, the plus buttons of a day stay on screen
    await page.goto('./#/plan');
    await expect(page.getByRole('heading', { name: 'Wochenplan' })).toBeVisible();
    await noSideways(page, 'meal plan');
    const plus = page.locator('section[aria-current="date"]').getByRole('button', { name: /^Abendessen am/ });
    await plus.scrollIntoViewIfNeeded();
    const box = (await plus.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(s.width);

    await noSideways(page);
    await page.goto(`./#/recipes/${id}/edit`);
    await expect(page.getByRole('heading', { name: 'Rezept bearbeiten' })).toBeVisible();
    await noSideways(page);
    await inViewport(page, page.getByRole('button', { name: 'Speichern' }));
    await inViewport(page, page.getByRole('button', { name: 'Abbrechen' }));

    // two timers running in cook mode: both tiles and "Weiter" are visible
    await page.evaluate((recipeId) => {
      const now = Date.now();
      const timer = (i: number, min: number) => ({
        id: `${now}-${i}`, label: `${min} min`, step: i, durationMs: min * 60_000, state: 'running',
        endsAt: now + min * 60_000, remainingMs: min * 60_000, recipeId, recipeTitle: 'Kürbissuppe mit Ingwer',
      });
      localStorage.setItem('recip.timers', JSON.stringify([timer(0, 20), timer(1, 10)]));
    }, id);
    await page.goto(`./#/recipes/${id}/cook`);
    await page.reload();
    const tiles = page.getByRole('timer');
    await expect(tiles).toHaveCount(2);
    for (const button of await page.getByRole('button', { name: 'Timer entfernen' }).all()) await inViewport(page, button);
    await inViewport(page, page.getByRole('button', { name: 'Weiter' }));
    await noSideways(page);
  });
}

test('the built page passes the phone text size on and keeps 16 px at normal size (decision 247)', async ({ page, request }) => {
  // the served index.html (not the service worker copy) carries the opt-in in its head
  const html = await (await request.get('./index.html')).text();
  expect(html).toMatch(/<head>[\s\S]*<meta name="text-scale" content="scale" \/>[\s\S]*<\/head>/);
  // no second scaling through env(preferred-text-scale) anywhere in the styles
  await page.goto('./');
  const css = await page.evaluate(async () => {
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')];
    return (await Promise.all(links.map(async (l) => (await fetch(l.href)).text()))).join('\n');
  });
  expect(css.length).toBeGreaterThan(1000);
  expect(css).not.toContain('preferred-text-scale');
  await expect(page.locator('meta[name="text-scale"]')).toHaveAttribute('content', 'scale');
  // at normal text size the root stays 16 px and nothing on the root sets its own size
  const root = await page.evaluate(() => ({ size: getComputedStyle(document.documentElement).fontSize, inline: document.documentElement.style.fontSize }));
  expect(root).toEqual({ size: '16px', inline: '' });
});

for (const width of [412, 360]) {
  test(`text at 200 % on ${width} px: no page is wider than the screen (decision 247)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 800 });
    await skipOnboarding(page);
    // test data first at normal size, then the large text for every page that follows
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        if (localStorage.getItem('e2e.largeFont')) document.documentElement.style.fontSize = '200%';
      });
    });
    await createRecipe(page, {
      title: 'Kürbissuppe mit Ingwer',
      ingredients: '1 Hokkaido-Kürbis\n400 ml Kokosmilch\nSalz und Pfeffer',
      steps: 'Kürbis würfeln und 20 Minuten kochen.\nMit der Kokosmilch pürieren.',
    });
    const id = page.url().split('/recipes/')[1]!.split(/[/?]/)[0]!;
    await addStepPhoto(page, 1, await drawPng(page, { width: 640, height: 480, photos: [{ y: 0, h: 480, seed: 1 }] }));
    await page.evaluate(() => localStorage.setItem('e2e.largeFont', '1'));

    const pages = ['/', `/recipes/${id}`, `/recipes/${id}/cook`, `/recipes/${id}/edit`, '/shopping', '/more', '/import', '/import/url',
      '/import/chat', '/import/screenshot', '/settings', '/settings/sync', '/settings/worker', '/settings/display', '/random', '/help', '/gaps'];
    for (const path of pages) {
      await page.goto(`./#${path}`);
      await page.reload();
      await expect(page.locator('main')).toBeVisible();
      await page.waitForTimeout(300);
      await noSideways(page, path);
    }
    // the whole prompt for the AI chat, with its long lists (decision 282)
    await page.goto('./#/import/chat');
    await page.reload();
    await page.getByRole('button', { name: 'Ganzen Prompt zeigen' }).click();
    await noSideways(page, 'chat prompt open');
    // editor with the ingredient list (and the step photo row with its three buttons)
    await page.goto(`./#/recipes/${id}/edit`);
    await page.reload();
    const toList = page.getByRole('button', { name: 'Als Liste bearbeiten' });
    await expect(toList.or(page.getByRole('button', { name: 'Als Text bearbeiten' }))).toBeVisible();
    if (await toList.isVisible()) await toList.dispatchEvent('click');
    await expect(page.getByRole('button', { name: 'Zutat hinzufügen' })).toBeVisible();
    await page.getByRole('button', { name: 'Foto von Schritt 1 entfernen' }).waitFor();
    await noSideways(page, 'editor list');
    // selection mode on the start page: the bin stays beside „Zu Sammlung hinzufügen“
    await page.goto('./#/');
    await page.reload();
    await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Zu Sammlung hinzufügen' })).toBeVisible();
    await noSideways(page, 'selection');
    const add = (await page.getByRole('button', { name: 'Zu Sammlung hinzufügen' }).boundingBox())!;
    const bin = (await page.getByRole('button', { name: 'Löschen', exact: true }).boundingBox())!;
    expect(Math.abs(add.y + add.height / 2 - (bin.y + bin.height / 2))).toBeLessThan(2);
    // the header buttons do not cover the wordmark
    const mark = (await page.locator('main header h1').boundingBox())!;
    const view = (await page.locator('main header').getByRole('button', { name: /^Ansicht: / }).boundingBox())!;
    expect(view.y >= mark.y + mark.height - 1 || view.x >= mark.x + mark.width - 1).toBe(true);
  });
}

test('text at 200 % on 360 px: product rows of the shopping list and "Einkaufen als" in the catalog fit (decision 253)', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
  await page.setViewportSize({ width: 360, height: 800 });
  await skipOnboarding(page);
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      if (localStorage.getItem('e2e.largeFont')) document.documentElement.style.fontSize = '200%';
    });
  });
  await createRecipe(page, { title: 'Zitronenkuchen mit Glasur', ingredients: '9 EL Zitronensaft\n1 TL Zitronenschale\n2 Eigelb\n1 Eiweiß', steps: 'Alles verrühren.' });
  await page.getByRole('button', { name: 'Zur Einkaufsliste' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Zutaten hinzufügen/ }).click();
  await expect(page.getByText(/auf die Einkaufsliste gesetzt/)).toBeVisible();
  await page.evaluate(() => localStorage.setItem('e2e.largeFont', '1'));
  await page.goto('./#/shopping');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /1 Bio-Zitrone/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /2 Zitronen/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /2 Eier/ })).toBeVisible();
  await page.waitForTimeout(300);
  await noSideways(page, 'shopping with product rows');
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/shopping-200.png`, fullPage: true });
  await page.goto('./#/settings/catalog');
  await page.getByPlaceholder('Zutat suchen').fill('Zitronenschale');
  await page.locator('main li').getByRole('button', { name: /^Zitronenschale/ }).first().click();
  await expect(page.getByRole('switch', { name: /Bio kaufen/ })).toBeAttached();
  await noSideways(page, 'catalog sheet');
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/catalog-200.png`, fullPage: true });
});

/** An invented recipe whose ingredient names are longer than a line at 200 % (F61, decision 275). */
const longWordRecipe = {
  title: 'Ofengemüse',
  ingredients: '2 Süßkartoffeln\n1 TL Paprikapulver edelsüß\n400 g Kichererbsen\n1 Bund Frühlingszwiebeln\n250 g Vollkornspaghetti',
  steps:
    'Süßkartoffeln schälen, würfeln und mit Paprikapulver edelsüß 25 Minuten backen.\nSüßkartoffelwürfelchen wenden. Kichererbsen abgießen und 10 Minuten mitrösten.\nVollkornspaghetti kochen und mit Frühlingszwiebeln mischen.',
};
const stepCount = longWordRecipe.steps.split('\n').length;

/** No box in `area` (itself included) has content wider than itself, and every piece of text is on the screen. */
async function nothingRunsOut(area: Locator, where: string) {
  await expect(area, where).toBeVisible();
  const found = await area.evaluate((root) => {
    const out: string[] = [];
    for (const el of [root, ...root.querySelectorAll('*')]) {
      // inline boxes have no clientWidth; screen reader texts are 1 px wide on purpose
      if (el.clientWidth > 1 && el.scrollWidth > el.clientWidth) out.push(`${el.tagName} "${el.textContent?.slice(0, 30)}": ${el.scrollWidth} > ${el.clientWidth}`);
    }
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      if (texts.currentNode.parentElement?.closest('.sr-only')) continue;
      const range = document.createRange();
      range.selectNodeContents(texts.currentNode);
      for (const r of range.getClientRects()) if (r.left < 0 || r.right > window.innerWidth) out.push(`"${texts.currentNode.textContent}" ends at ${r.right}`);
    }
    return out;
  });
  expect(found, where).toEqual([]);
}

const cookStep = (page: Page) => page.locator('main p[class*="text-[1.6rem]"]');
/** The scrolling step area of the cooking mode (it hides a sideways overflow from the page width). */
const cookArea = (page: Page) => page.locator('main > div.overflow-y-auto');

for (const width of [412, 360]) {
  test(`text at 200 % on ${width} px: long words and amounts stay inside (decision 275)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
    await page.setViewportSize({ width, height: 800 });
    await skipOnboarding(page);
    await createRecipe(page, longWordRecipe);
    const path = `./#/recipes/${page.url().split('/recipes/')[1]!}`;
    await largeFont(page, '200%');

    await page.goto(path);
    await page.reload();
    // all areas are checked even if one fails, so a failure names every place
    const section = (name: string) => page.locator('main section').filter({ has: page.getByRole('heading', { name, exact: true }) });
    const soft = async (area: Locator, where: string) => {
      try {
        await nothingRunsOut(area, where);
      } catch (e) {
        expect.soft(String(e), where).toBe('');
      }
    };
    await soft(section('Zutaten').locator('ul'), 'recipe page, ingredients');
    await soft(section('Zubereitung').locator('ol'), 'recipe page, steps');
    const form = section('Notizen').locator('form');
    await soft(form, 'recipe page, note form');
    expect.soft((await form.locator('textarea').boundingBox())!.width, 'note field is wide enough to type in').toBeGreaterThan(200);

    await page.goto(`${path}/cook`);
    for (let n = 1; n <= stepCount; n++) {
      await expect(page.getByText(`Schritt ${n} von ${stepCount}`)).toBeVisible();
      await expect(page.getByRole('region', { name: 'Dafür brauchst du' })).toBeVisible();
      await soft(cookArea(page), `cooking mode, step ${n}`);
      // the step cannot be pushed sideways (it had a scrollbar of its own), and the text is not just cut off
      const area = await cookArea(page).evaluate((el) => ({ over: el.scrollWidth - el.clientWidth, x: getComputedStyle(el).overflowX }));
      expect.soft(area.over, `sideways scrolling in step ${n}`).toBeLessThanOrEqual(0);
      expect.soft(area.x, 'overflow is not hidden').not.toBe('hidden');
      if (n < stepCount) await page.getByRole('button', { name: 'Weiter' }).click();
    }

    await page.goto(`${path}/edit`);
    await ingredientsTextbox(page);
    const preview = page.getByRole('heading', { name: 'Vorschau' }).locator('..');
    await expect(preview.locator('li')).toHaveCount(5);
    await soft(preview, 'editor, preview');
  });
}

test('text at 200 % on 360 px: the same ingredient of two sections with long headings stays inside (decision 279)', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
  await page.setViewportSize({ width: 360, height: 800 });
  await skipOnboarding(page);
  await createRecipe(page, {
    title: 'Schmandkuchen',
    ingredients: 'Für den Vollkornhefeteig:\n250 g Mehl\n1500 g Puderzucker\nFür die Zitronenschmandfüllung:\n200 g Schmand\n30 g Puderzucker',
    steps: 'Puderzucker sieben.\nMehl und Puderzucker mischen.',
  });
  const path = `./#/recipes/${page.url().split('/recipes/')[1]!}/cook`;
  await largeFont(page, '200%');
  await page.goto(path);
  await page.reload();
  const items = page.getByRole('region', { name: 'Dafür brauchst du' }).getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.nth(1)).toContainText('Für die Zitronenschmandfüllung');
  await nothingRunsOut(cookArea(page), 'unclear step');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByText('Schritt 2 von 2')).toBeVisible();
  await expect(items.filter({ hasText: 'Puderzucker' })).toHaveCount(1);
  await nothingRunsOut(cookArea(page), 'clear step');
});

test('normal text size on 412 px: no word of a step is hyphenated or broken (decision 275)', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
  await page.setViewportSize({ width: 412, height: 800 });
  await skipOnboarding(page);
  await createRecipe(page, longWordRecipe);
  /** Words that stand on more than one line. */
  const brokenWords = (el: Locator) =>
    el.evaluate((p) => {
      const out: string[] = [];
      const texts = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        if (texts.currentNode.parentElement?.closest('.sr-only')) continue;
        for (const m of (texts.currentNode.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(texts.currentNode, m.index);
          range.setEnd(texts.currentNode, m.index + m[0].length);
          if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(m[0]);
        }
      }
      return out;
    });
  const steps = page.locator('main ol li p');
  await expect(steps).toHaveCount(stepCount);
  for (const p of await steps.all()) {
    await expect(p).toHaveCSS('hyphens', 'manual');
    expect(await brokenWords(p)).toEqual([]);
  }
  await page.goto(`./#/recipes/${page.url().split('/recipes/')[1]!}/cook`);
  for (let n = 1; n <= stepCount; n++) {
    await expect(page.getByText(`Schritt ${n} von ${stepCount}`)).toBeVisible();
    await expect(cookStep(page)).toHaveCSS('hyphens', 'manual');
    expect(await brokenWords(cookStep(page)), `step ${n}`).toEqual([]);
    if (n < stepCount) await page.getByRole('button', { name: 'Weiter' }).click();
  }
});

for (const { width, font } of [{ width: 412, font: '200%' }, { width: 360, font: '200%' }, { width: 412, font: '100%' }, { width: 360, font: '100%' }]) {
  test(`recipe list, long title at ${font} on ${width} px: ${font === '200%' ? 'three lines, hyphenated' : 'two lines, row as high as before'} (decision 275)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
    await page.setViewportSize({ width, height: 800 });
    await skipOnboarding(page);
    const title = 'Süßkartoffel-Kichererbsen-Eintopf mit Frühlingszwiebeln und Paprikapulver';
    await createRecipe(page, { ...longWordRecipe, title });
    await largeFont(page, font);
    await page.goto('./#/');
    await page.reload();
    const large = font === '200%';
    const check = async (row: Locator) => {
      const heading = row.getByRole('heading', { name: title });
      await expect(heading).toHaveCSS('hyphens', large ? 'auto' : 'manual');
      const lines = await heading.evaluate((el) => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
      expect(lines).toBe(large ? 3 : 2);
      expect(await heading.evaluate((el) => el.scrollWidth - el.clientWidth), 'title stays in its column').toBeLessThanOrEqual(0);
      const height = Math.round((await row.boundingBox())!.height);
      if (large) expect(height).toBeGreaterThan(104);
      else expect(height).toBe(104);
    };
    await check(page.locator('main a[href*="/recipes/"]').filter({ hasText: title }));
    await noSideways(page, 'recipe list');
    // the circle of the selection mode narrows the title, but does not change the rule
    await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
    await check(page.getByRole('checkbox', { name: `${title} auswählen` }));
  });
}

/** Lines a text stands on, and the words that are split over two lines. */
async function linesOf(el: Locator) {
  return el.evaluate((root) => {
    const node = document.createTreeWalker(root, NodeFilter.SHOW_TEXT).nextNode()!;
    const tops = (from: number, to: number) => {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, to);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    };
    const text = node.textContent!;
    return {
      lines: tops(0, text.length),
      split: [...text.matchAll(/\S+/g)].filter((m) => tops(m.index, m.index + m[0].length) > 1).map((m) => m[0]),
    };
  });
}

test('text at 200 % on 360 px: diet badge and average stay in the list, also while selecting and in a collection (decision 276)', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
  await page.setViewportSize({ width: 360, height: 800 });
  await skipOnboarding(page);
  const title = 'Suppe mit Lachs';
  await createRecipe(page, { title, ingredients: '400 g Lachsfilet\n1 Zwiebel', steps: 'Alles kochen.' });
  await page.getByRole('radio', { name: '4 Sterne' }).first().click();
  // a collection with the recipe
  await page.getByRole('button', { name: 'Sammlungen ändern' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Name der neuen Sammlung').fill('Suppen');
  await sheet.getByLabel('Name der neuen Sammlung').press('Enter');
  await expect(sheet.getByRole('checkbox', { name: /Suppen/ })).toBeChecked();
  await largeFont(page, '200%');

  const check = async (row: Locator, where: string) => {
    await expect(row.getByText('Pescetarisch'), where).toBeVisible();
    await expect(row.getByText('Ø 4'), where).toBeVisible();
    await expect.soft(async () => nothingRunsOut(row, where), where).toPass({ timeout: 2000 });
    const badge = (await row.getByText('Pescetarisch').boundingBox())!;
    expect.soft(badge.x + badge.width, `${where}: badge ends inside the page margin`).toBeLessThanOrEqual(320.5);
    // the title still shows whole words
    expect.soft((await linesOf(row.getByRole('heading'))).split, `${where}: split words`).toEqual([]);
  };
  await page.goto('./#/');
  await page.reload();
  const link = page.locator('main a[href*="/recipes/"]').filter({ hasText: title });
  await check(link, 'list');
  await noSideways(page, 'list');
  await page.getByRole('button', { name: 'Auswählen', exact: true }).click();
  await check(page.getByRole('checkbox', { name: `${title} auswählen` }), 'selecting');
  await noSideways(page, 'selecting');
  await page.goto('./#/collections');
  await page.locator('main').getByRole('link', { name: /Suppen/ }).click();
  await check(link, 'collection');
  await noSideways(page, 'collection');
});

test('text at 200 % on 360 px: recipe title, head of the ingredients and last page of the cooking mode fit (decision 276)', async ({ page }, info) => {
  test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
  await page.setViewportSize({ width: 360, height: 800 });
  await skipOnboarding(page);
  await createRecipe(page, { title: 'Süßkartoffelwürfelchen', ingredients: '2 Süßkartoffeln', steps: 'Alles kochen.', servings: 12 });
  const path = `./#/recipes/${page.url().split('/recipes/')[1]!}`;
  const title = page.locator('main h1');
  // normal text size: as before, nothing is hyphenated
  await expect(title).toHaveCSS('hyphens', 'manual');
  await expect(title).toHaveCSS('font-size', '28px');
  await largeFont(page, '200%');
  await page.goto(path);
  await page.reload();
  await expect.soft(title).toHaveAttribute('lang', 'de');
  await expect.soft(title, 'recipe title is hyphenated').toHaveCSS('hyphens', 'auto');
  await expect.soft(async () => nothingRunsOut(title, 'recipe title'), 'recipe title').toPass({ timeout: 2000 });
  const ingredients = page.locator('main section').filter({ has: page.getByRole('heading', { name: 'Zutaten', exact: true }) });
  await expect.soft(async () => nothingRunsOut(ingredients, 'ingredients with servings'), 'ingredients with servings').toPass({ timeout: 2000 });
  await noSideways(page, 'recipe page');

  await page.goto(`${path}/cook`);
  await page.getByRole('button', { name: 'Fertig' }).click();
  const heading = page.getByRole('heading', { name: /als gekocht markieren/ });
  await expect(heading).toBeVisible();
  await expect.soft(async () => nothingRunsOut(cookArea(page), 'finish page'), 'finish page').toPass({ timeout: 2000 });
  // no word is split, so the question mark does not stand alone
  expect.soft((await linesOf(heading)).split).toEqual([]);
  await noSideways(page, 'finish page');
});

for (const { width, font } of [{ width: 360, font: '100%' }, { width: 412, font: '100%' }, { width: 360, font: '200%' }, { width: 412, font: '200%' }]) {
  test(`step photos in the editor at ${font} on ${width} px: buttons below the text (decision 276)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'pixel', 'Android only: Safari does not pass the text size on');
    await page.setViewportSize({ width, height: 800 });
    await skipOnboarding(page);
    await createRecipe(page, { title: 'Ofengemüse', ingredients: '2 Kartoffeln', steps: 'Kartoffeln schälen, würfeln und im Ofen backen, bis sie weich sind.\nMit Kräutern servieren.' });
    const path = `./#/recipes/${page.url().split('/recipes/')[1]!}`;
    await addStepPhoto(page, 1, await drawPng(page, { width: 640, height: 480, photos: [{ y: 0, h: 480, seed: 1 }] }));
    await largeFont(page, font);
    await page.goto(`${path}/edit`);
    await page.reload();
    const row = page.locator('main li').filter({ has: page.getByRole('button', { name: 'Foto von Schritt 1 entfernen' }) });
    await expect(row).toBeVisible();
    const box = async (el: Locator) => (await el.boundingBox())!;
    const text = await box(row.getByText(/Kartoffeln schälen/));
    const inner = await row.evaluate((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const photo = el.firstElementChild!.getBoundingClientRect();
      return { left: r.left + parseFloat(s.paddingLeft), right: r.right - parseFloat(s.paddingRight), besidePhoto: r.right - parseFloat(s.paddingRight) - photo.right - parseFloat(s.columnGap) };
    });
    // all the room beside the photo, or the whole row once the text stands below it
    expect.soft(text.width).toBeGreaterThanOrEqual(inner.besidePhoto - 1);
    expect.soft(text.width).toBeGreaterThan(180);
    const buttons = ['Foto von Schritt 1 tauschen', 'Foto von Schritt 1 zuschneiden', 'Foto von Schritt 1 entfernen'].map((name) => row.getByRole('button', { name }));
    for (const b of buttons) {
      const r = await box(b);
      expect.soft(r.width).toBeGreaterThanOrEqual(44);
      expect.soft(r.height).toBeGreaterThanOrEqual(44);
      expect.soft(r.y, 'button below the text').toBeGreaterThanOrEqual(text.y + text.height - 1);
      expect.soft(r.x).toBeGreaterThanOrEqual(inner.left - 1);
    }
    const last = await box(buttons[2]!);
    expect.soft(Math.abs(last.x + last.width - inner.right), 'aligned to the right').toBeLessThanOrEqual(1);
    await noSideways(page, 'editor');
    // the row without a photo keeps its button beside the text at normal size
    if (font === '100%') {
      const plain = page.locator('main li').filter({ has: page.getByRole('button', { name: 'Foto zu Schritt 2 hinzufügen' }) });
      expect(Math.round((await box(plain)).height)).toBe(64);
    }
  });
}
