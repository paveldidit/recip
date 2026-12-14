import { describe, expect, it } from 'vitest';
import chefkoch from './fixtures/chefkoch-style.html?raw';
import wprm from './fixtures/wprm-metric-imperial.html?raw';
import yoast from './fixtures/yoast-graph.html?raw';
import tasty from './fixtures/tasty-recipes.html?raw';
import microdata from './fixtures/microdata.html?raw';
import heuristic from './fixtures/heuristic-only.html?raw';
import kptShare from './fixtures/kptncook-share.html?raw';
import kptTeaser from './fixtures/kptncook-teaser.html?raw';
import kptEmbedded from './fixtures/kptncook-embedded.html?raw';
import kptJsonLd from './fixtures/kptncook-jsonld.html?raw';
import stepImages from './fixtures/step-images.html?raw';
import { extractors, runExtractors } from '../src/extractors';
import { ImportError } from '../src/lib/errors';
import { cleanText, parseDuration, parseYield } from '../src/lib/text';

const u = (s: string) => new URL(s);

describe('registry', () => {
  it('orders specific extractors before generic ones', () => {
    expect(extractors.list().map((e) => e.id)).toEqual(['kptncook', 'json-ld', 'microdata', 'heuristic']);
  });
});

describe('text helpers', () => {
  it('parses ISO durations', () => {
    expect(parseDuration('PT1H30M')).toBe(90);
    expect(parseDuration('PT45M')).toBe(45);
    expect(parseDuration('P0DT2H')).toBe(120);
    expect(parseDuration('P1D')).toBe(1440);
    expect(parseDuration('nonsense')).toBeUndefined();
    expect(parseDuration('PT0M')).toBeUndefined();
  });
  it('cleans entities, tags and whitespace', () => {
    expect(cleanText('  <b>Salz</b> &amp;\n Pfeffer&nbsp;&#8211; &auml;&#x42; ')).toBe('Salz & Pfeffer – äB');
    expect(cleanText('Tom &amp;amp; Jerry')).toBe('Tom & Jerry');
  });
  it('parses yields', () => {
    expect(parseYield('4 Portionen')).toEqual({ servings: 4, servingsText: '4 Portionen' });
    expect(parseYield(6)).toEqual({ servings: 6 });
    expect(parseYield(['4', '4 servings'])).toEqual({ servings: 4, servingsText: '4 servings' });
    expect(parseYield('Makes 12 cookies').servings).toBe(12);
  });
});

describe('JSON-LD (Chefkoch style)', () => {
  it('extracts a full recipe', async () => {
    const r = await runExtractors(chefkoch, u('https://www.chefkoch.de/rezepte/123/linsentopf.html'));
    expect(r).toMatchObject({
      title: 'Linsen-Kürbis-Topf',
      description: 'Ein erfundener Eintopf & sehr einfach.',
      extractor: 'json-ld',
      sourceName: 'Chefkoch',
      sourceUrl: 'https://www.chefkoch.de/rezepte/123/linsentopf.html',
      language: 'de',
      imageUrl: 'https://img.example.org/linsentopf-1.jpg',
      servings: 4,
      servingsText: '4 Portionen',
      prepTimeMin: 20,
      cookTimeMin: 70,
      totalTimeMin: 90,
      cuisineHints: ['Deutsch'],
      categoryHints: ['Hauptspeise', 'Eintopf'],
      keywords: ['Vegetarisch', 'Herbst', 'einfach'],
    });
    expect(r.ingredients).toHaveLength(6);
    expect(r.ingredients[5]?.text).toBe('Salz & Pfeffer');
    expect(r.steps).toHaveLength(3);
  });
});

describe('JSON-LD @graph (Yoast style)', () => {
  it('finds the Recipe in the graph and flattens HowToSections', async () => {
    const r = await runExtractors(yoast, u('https://blog.example.org/tomato-soup/'));
    expect(r.title).toBe('Tomato Soup');
    expect(r.steps).toEqual(['Fry the onion and garlic.', 'Add tomatoes and stock.', 'Blend until smooth.']);
    expect(r.servings).toBe(4);
    expect(r.servingsText).toBe('4 servings');
    expect(r.imageUrl).toBe('https://blog.example.org/img/soup.jpg');
    expect(r.sourceName).toBe('Example Kitchen Blog');
    expect(r.language).toBe('en');
    expect(r.totalTimeMin).toBe(45);
    expect(r.stepImages).toBeUndefined();
  });
});

describe('JSON-LD step photos (HowToStep.image)', () => {
  it('delivers one photo per step with the index of the flattened step list', async () => {
    const r = await runExtractors(stepImages, u('https://rezepte.example.org/ofengemuese/'));
    expect(r.steps).toEqual([
      'Ofen auf 200 °C vorheizen.',
      'Paprika und Zucchini in Stücke schneiden.',
      'Mit Öl mischen und auf ein Blech geben.',
      'Feta darüberbröseln und 25 Minuten backen.',
      'Sofort servieren.',
    ]);
    expect(r.imageUrl).toBe('https://img.example.org/ofengemuese/cover.jpg');
    // relative URLs resolved, ImageObject/array forms read, section photo and data: URLs ignored
    expect(r.stepImages).toEqual([
      { step: 0, url: 'https://rezepte.example.org/img/ofengemuese/step-1.jpg' },
      { step: 1, url: 'https://img.example.org/ofengemuese/step-2.jpg' },
      { step: 3, url: 'https://img.example.org/ofengemuese/step-4.jpg' },
    ]);
  });
});

describe('WP Recipe Maker markup (Pickup Limes style)', () => {
  it('keeps groups and metric + imperial amounts', async () => {
    const r = await runExtractors(wprm, u('https://www.pickuplimes.com/recipe/oat-bars-1'));
    expect(r.extractor).toBe('heuristic');
    expect(r.sourceName).toBe('Pickup Limes');
    expect(r.title).toBe('Sample Oat Bars');
    expect(r.servings).toBe(12);
    expect(r.ingredients).toEqual([
      { text: '200 g (7 oz) rolled oats', group: 'Base' },
      { text: '1/2 cup maple syrup, warmed', group: 'Base' },
      { text: '50 g chopped hazelnuts', group: 'Topping' },
    ]);
    expect(r.steps).toEqual(['Mix the oats with the syrup.', 'Press into a tin and bake for 25 minutes.']);
    expect(r.imageUrl).toBe('https://cdn.example.org/oat-bars.jpg');
  });
});

describe('Tasty Recipes markup', () => {
  it('reads grouped ingredients and steps', async () => {
    const r = await runExtractors(tasty, u('https://food.example.com/pancakes/'));
    expect(r.title).toBe('Sample Pancakes');
    expect(r.ingredients.map((i) => i.group)).toEqual(['Batter', 'Batter', 'Batter', 'To serve']);
    expect(r.steps).toHaveLength(2);
    expect(r.servings).toBe(8);
    expect(r.sourceName).toBe('food.example.com');
  });
});

describe('Microdata', () => {
  it('extracts itemprop data', async () => {
    const r = await runExtractors(microdata, u('https://www.salate.example.de/gurke'));
    expect(r.extractor).toBe('microdata');
    expect(r.title).toBe('Gurkensalat mit Dill');
    expect(r.ingredients.map((i) => i.text)).toEqual(['1 Salatgurke', '2 EL Essig', '1 Bund Dill']);
    expect(r.steps).toEqual(['Gurke hobeln.', 'Mit Essig und Dill mischen.']);
    expect(r.imageUrl).toBe('https://www.salate.example.de/pics/gurke.jpg');
    expect(r.prepTimeMin).toBe(15);
    expect(r.servings).toBe(2);
    expect(r.categoryHints).toEqual(['Salat']);
  });
});

describe('Heuristic headings', () => {
  it('uses Zutaten/Zubereitung headings and ignores navigation/comments', async () => {
    const r = await runExtractors(heuristic, u('https://blog.example.de/griesbrei'));
    expect(r.extractor).toBe('heuristic');
    expect(r.title).toBe('Omas Griesbrei');
    expect(r.ingredients.map((i) => i.text)).toEqual(['500 ml Milch', '60 g Grieß', '1 TL Zucker']);
    expect(r.steps).toEqual(['Milch aufkochen.', 'Grieß einrühren und quellen lassen.']);
    expect(r.imageUrl).toBe('https://pics.example.org/brei.jpg');
    expect(r.warnings).toContain('heuristic-extraction');
  });
});

describe('KptnCook', () => {
  it('extracts a share page that carries schema.org data', async () => {
    const r = await runExtractors(kptShare, u('https://mobile.kptncook.com/recipe/invented/invented-1'));
    expect(r.extractor).toBe('kptncook');
    expect(r.sourceName).toBe('KptnCook');
    expect(r.ingredients).toHaveLength(3);
    expect(r.steps).toHaveLength(2);
  });
  it('reads a share page with the structure reported for real pages (JSON-LD with step photos)', async () => {
    const r = await runExtractors(kptJsonLd, u('https://app.kptncook.com/de/recipes/invented/invented-1'));
    expect(r.extractor).toBe('kptncook');
    expect(r.sourceName).toBe('KptnCook');
    expect(r.title).toBe('Linsen-Ofenbowl');
    expect(r.servings).toBe(2);
    expect(r.prepTimeMin).toBe(15);
    expect(r.totalTimeMin).toBe(40);
    expect(r.language).toBe('de');
    expect(r.imageUrl).toBe('https://images.example.org/cover.jpg');
    expect(r.ingredients.map((i) => i.text)).toEqual(['250 g Süßkartoffel', '100 g rote Linsen', '1 Zwiebel', '½ Gurke', '2 EL Olivenöl', 'Salz']);
    expect(r.steps).toHaveLength(3);
    // the share page shows only the first steps (Nr. 136)
    expect(r.warnings).toContain('partial-steps');
    expect(r.sourceUrl).toBe('https://app.kptncook.com/de/recipes/invented/invented-1');
    expect(r.stepImages).toEqual([
      { step: 0, url: 'https://images.example.org/step-1.jpg' },
      { step: 1, url: 'https://images.example.org/step-2.jpg' },
      { step: 2, url: 'https://images.example.org/step-3.jpg' },
    ]);
  });
  it('gives the page address without the parameters each share adds (Nr. 196)', async () => {
    const r = await runExtractors(kptJsonLd, u('https://app.kptncook.com/de/recipes/invented/invented-1/?_branch_match_id=7&lang=de#top'));
    expect(r.sourceUrl).toBe('https://app.kptncook.com/de/recipes/invented/invented-1');
  });
  it('reads a recipe embedded as JSON in the page (invented shape)', async () => {
    const r = await runExtractors(kptEmbedded, u('https://app.kptncook.com/de/recipes/invented/invented-1'));
    expect(r.extractor).toBe('kptncook');
    expect(r.title).toBe('Linsen-Ofenbowl');
    expect(r.servings).toBe(2);
    expect(r.ingredients.map((i) => i.text)).toEqual(['250 g Süßkartoffel', '½ Gurke', '1 ½ EL Olivenöl', 'Salz']);
    expect(r.steps).toEqual([
      'Ofen auf 200 °C vorheizen. Süßkartoffel würfeln.',
      'Mit Öl und Salz mischen und 25 Minuten backen.',
      'Gurke würfeln und alles in Schalen anrichten.',
    ]);
    expect(r.imageUrl).toBe('https://images.example.org/cover.jpg');
    expect(r.stepImages).toEqual([{ step: 0, url: 'https://images.example.org/step-1.jpg' }]);
    expect(r.language).toBe('de');
  });
  it('does not accept embedded data without steps (teaser)', async () => {
    const teaser = kptEmbedded.replace(/"steps":\[[\s\S]*?\]\}\}\}\}/, '"steps":[]}}}}');
    expect(teaser).not.toBe(kptEmbedded);
    const err = await runExtractors(teaser, u('https://app.kptncook.com/de/recipes/invented/invented-1')).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'unsupported-source', redirect: 'screenshot' });
  });
  it('drops a step that is only "Alles parat?" together with its photo (Nr. 213)', async () => {
    // invented page: a transition step with a photo of all ingredients, then two real steps with photos
    const page = (first: string) => `<html><head><script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Erfundene Ofenbowl',
      recipeIngredient: ['200 g Kichererbsen', '1 Paprika'],
      recipeInstructions: [
        { '@type': 'HowToStep', text: first, image: 'https://images.example.org/all.jpg' },
        { '@type': 'HowToStep', text: 'Paprika würfeln.', image: 'https://images.example.org/one.jpg' },
        { '@type': 'HowToStep', text: 'Alles 20 Minuten backen.', image: 'https://images.example.org/two.jpg' },
      ],
    })}</script></head><body></body></html>`;
    const url = u('https://app.kptncook.com/de/recipes/invented/invented-1');
    for (const first of ['Alles parat?', 'alles PARAT', "Los geht’s!"]) {
      const r = await runExtractors(page(first), url);
      expect(r.steps).toEqual(['Paprika würfeln.', 'Alles 20 Minuten backen.']);
      expect(r.stepImages).toEqual([
        { step: 0, url: 'https://images.example.org/one.jpg' },
        { step: 1, url: 'https://images.example.org/two.jpg' },
      ]);
    }
    // a step that goes on after the question stays, with its photo
    const kept = await runExtractors(page('Alles parat? Dann den Ofen vorheizen.'), url);
    expect(kept.steps).toEqual(['Alles parat? Dann den Ofen vorheizen.', 'Paprika würfeln.', 'Alles 20 Minuten backen.']);
    expect(kept.stepImages?.map((i) => i.step)).toEqual([0, 1, 2]);
  });
  it('keeps "Alles parat?" steps of other sources (Nr. 213: KptnCook only)', async () => {
    const html = `<html><head><script type="application/ld+json">${JSON.stringify({
      '@type': 'Recipe',
      name: 'Erfundener Eintopf',
      recipeIngredient: ['1 Zwiebel'],
      recipeInstructions: ['Alles parat?', 'Zwiebel würfeln.'],
    })}</script></head><body></body></html>`;
    const r = await runExtractors(html, u('https://example.org/eintopf'));
    expect(r.steps).toEqual(['Alles parat?', 'Zwiebel würfeln.']);
  });
  it('redirects to screenshot import when the page has no recipe data', async () => {
    const err = await runExtractors(kptTeaser, u('https://mobile.kptncook.com/recipe/invented/invented-1')).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ImportError);
    expect(err).toMatchObject({ code: 'unsupported-source', redirect: 'screenshot' });
  });
});

describe('no recipe', () => {
  it('reports no-recipe-found', async () => {
    const err = await runExtractors('<html><body><p>Hello</p></body></html>', u('https://example.com/')).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'no-recipe-found' });
  });
});
