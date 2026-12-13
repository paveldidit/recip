import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { ingredientCategories } from '../config/ingredient-categories';
import { IngredientCatalog, editDistance, foldText, ingredientFamilies, type Ingredient } from '../src';

const base = baseData as Ingredient[];
const catalog = new IngredientCatalog(base);

describe('base ingredient data', () => {
  it('has 350-500 entries with unique kebab-case ids', () => {
    expect(base.length).toBeGreaterThanOrEqual(350);
    expect(base.length).toBeLessThanOrEqual(500);
    const ids = base.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('uses valid categories and diets', () => {
    const cats = new Set(ingredientCategories.map((c) => c.id));
    for (const i of base) {
      expect(cats.has(i.category), `${i.id}: ${i.category}`).toBe(true);
      expect(['vegan', 'vegetarian', 'pescatarian', 'meat']).toContain(i.diet);
      expect(i.name.length).toBeGreaterThan(1);
    }
  });

  it('maps every folded name/synonym to exactly one ingredient', () => {
    const owner = new Map<string, string>();
    const clashes: string[] = [];
    for (const i of base) {
      for (const n of [i.name, ...i.synonyms]) {
        const k = foldText(n);
        const prev = owner.get(k);
        if (prev && prev !== i.id) clashes.push(`${k}: ${prev} / ${i.id}`);
        owner.set(k, i.id);
      }
    }
    expect(clashes).toEqual([]);
  });

  it('has sane densities and diet flags', () => {
    for (const i of base) if (i.densityGPerMl !== undefined) expect(i.densityGPerMl).toBeGreaterThan(0.1);
    expect(catalog.get('flour')?.densityGPerMl).toBeCloseTo(0.52, 2);
    expect(catalog.get('gelatin')?.diet).toBe('meat');
    expect(catalog.get('fish-sauce')?.diet).toBe('pescatarian');
    expect(catalog.get('honey')?.diet).toBe('vegetarian');
    expect(catalog.get('egg')?.diet).toBe('vegetarian');
    expect(catalog.get('tofu')?.diet).toBe('vegan');
    expect(catalog.get('salt')?.isStaple).toBe(true);
    expect(catalog.get('zucchini')?.isStaple).toBe(false);
  });
});

const cases: [string, string | undefined][] = [
  // German
  ['Zwiebel', 'onion'],
  ['Zwiebeln', 'onion'],
  ['kleine Zwiebeln', 'onion'],
  ['rote Zwiebel', 'red-onion'],
  ['fein gehackte Zwiebel', 'onion'],
  ['Möhren', 'carrot'],
  ['Karotte', 'carrot'],
  ['Äpfel', 'apple'],
  ['frische Tomaten', 'tomato'],
  ['gehackte Tomaten', 'canned-tomatoes'],
  ['Cherrytomaten', 'cherry-tomato'],
  ['Kartoffeln', 'potato'],
  ['mehligkochende Kartoffeln', 'potato'],
  ['Knoblauchzehen', 'garlic'],
  ['Olivenöl', 'olive-oil'],
  ['natives Olivenöl extra', 'olive-oil'],
  ['Kichererbsen', 'chickpeas'],
  ['Kichererbse', 'chickpeas'],
  ['Zuckerschoten', 'snap-peas'],
  ['Zucker', 'sugar'],
  ['brauner Zucker', 'brown-sugar'],
  ['Vanillezucker', 'vanilla-sugar'],
  ['Puderzucker', 'powdered-sugar'],
  ['Weizenmehl Type 405', 'flour'],
  ['Haferflocken', 'oats'],
  ['Sojamilch', 'soy-milk'],
  ['Hafermilch', 'oat-milk'],
  ['vegane Butter', 'vegan-butter'],
  ['Butter', 'butter'],
  ['Rote Bete', 'beetroot'],
  ['Frühlingszwiebeln', 'spring-onion'],
  ['Räuchertofu', 'tofu'],
  ['Hähnchenbrustfilet', 'chicken-breast'],
  ['Gemüsebrühe', 'broth-vegetable'],
  ['Petersilie', 'parsley'],
  ['glatte Petersilie', 'parsley'],
  ['Salz', 'salt'],
  ['Pfeffer aus der Mühle', 'pepper'],
  ['Hefeflocken', 'nutritional-yeast'],
  ['Wasser', 'water'],
  ['Fischsauce', 'fish-sauce'],
  // English
  ['zucchini', 'zucchini'],
  ['courgettes', 'zucchini'],
  ['bell peppers', 'bell-pepper'],
  ['red capsicum', 'red-bell-pepper'],
  ['garbanzo beans', 'chickpeas'],
  ['cilantro', 'cilantro'],
  ['fresh coriander', 'cilantro'],
  ['eggplant', 'eggplant'],
  ['aubergines', 'eggplant'],
  ['scallions', 'spring-onion'],
  ['spring onions', 'spring-onion'],
  ['chopped fresh parsley', 'parsley'],
  ['all-purpose flour', 'flour'],
  ['extra virgin olive oil', 'olive-oil'],
  ['unsalted butter', 'butter'],
  ['heavy cream', 'cream'],
  ['brown sugar', 'brown-sugar'],
  ['powdered sugar', 'powdered-sugar'],
  ['baking soda', 'baking-soda'],
  ['diced tomatoes', 'canned-tomatoes'],
  ['ground cumin', 'cumin'],
  ['garlic cloves', 'garlic'],
  ['cherry tomatoes', 'cherry-tomato'],
  ['rolled oats', 'oats'],
  ['potatoes', 'potato'],
  ['dairy-free butter', 'vegan-butter'],
  // spreads, pastes and creams are their own ingredients, not the base ingredient
  ['15 g Cashewmus', 'cashew-butter'],
  ['Cashewkerne', 'cashews'],
  ['Kokosmus', 'coconut-butter'],
  ['Kokosöl', 'coconut-oil'],
  ['Sardellenpaste', 'anchovy-paste'],
  ['Balsamicocreme', 'balsamic-cream'],
  ['Balsamico', 'balsamic-vinegar'],
  ['Mandelmus', 'almond-butter'],
  ['Erdnussmus', 'peanut-butter'],
  // must stay unmatched / not accidentally staples
  ['Zuckerschotenmischung xyz', undefined],
  ['irgendetwas Unbekanntes', undefined],
  ['', undefined],
];

describe('IngredientCatalog.match', () => {
  it.each(cases)('%s → %s', (input, expected) => {
    expect(catalog.match(input)?.ingredient.id).toBe(expected);
  });

  it('never turns a sugar snap pea into sugar', () => {
    expect(catalog.match('Zuckerschoten')?.ingredient.isStaple).toBe(false);
    expect(catalog.match('Zucker Schoten')?.ingredient.isStaple).not.toBe(true);
  });

  it('reports exact matches with score 1 and partial ones lower', () => {
    expect(catalog.match('Zwiebel')?.score).toBe(1);
    expect(catalog.match('gehackte Zwiebel')?.score).toBeLessThan(1);
  });

  it('applies custom overrides', () => {
    const c = new IngredientCatalog(base, [
      { id: 'onion', updatedAt: 'x', addSynonyms: ['Zipolle'] },
      { id: 'my-thing', updatedAt: 'x', name: 'Meine Zutat', category: 'other', diet: 'vegan' },
    ]);
    expect(c.match('Zipolle')?.ingredient.id).toBe('onion');
    expect(c.match('Meine Zutat')?.ingredient.id).toBe('my-thing');
  });
});

describe('IngredientCatalog.match: hyphens, mushrooms, curry paste (F14, F15)', () => {
  it.each([
    ['Shiitake-Pilze', 'shiitake'],
    ['Austern-Pilze', 'oyster-mushroom'],
    ['Kirsch-Tomaten', 'cherry-tomato'],
    ['Pilze', 'mushroom'],
    ['braune Champignons', 'mushroom'],
    ['Portobellos', 'portobello'],
    ['Portobello-Pilze', 'portobello'],
    ['Riesenchampignons', 'portobello'],
    ['Steinpilzpilze', 'porcini'],
    ['rote Currypaste', 'curry-paste'],
    ['grüne Curry-Paste', 'curry-paste'],
    ['Thai-Currypaste', 'curry-paste'],
    ['Currypaste', 'curry-paste'],
    ['Curry', 'curry-powder'],
    ['Spaghettinudeln', 'spaghetti'],
  ])('%s → %s', (input, expected) => {
    expect(catalog.match(input)?.ingredient.id).toBe(expected);
  });

  it('finds hyphenated names in the search', () => {
    expect(catalog.search('Shiitake-Pilze')[0]?.id).toBe('shiitake');
    expect(catalog.search('Curry-Paste')[0]?.id).toBe('curry-paste');
  });
});

describe('IngredientCatalog.search', () => {
  it('finds by prefix, synonym and umlaut-less input', () => {
    expect(catalog.search('zwieb')[0]?.id).toBe('onion');
    expect(catalog.search('chickpea')[0]?.id).toBe('chickpeas');
    expect(catalog.search('mohre')[0]?.id).toBe('carrot');
    expect(catalog.search('olive oil')[0]?.id).toBe('olive-oil');
    expect(catalog.search('')).toEqual([]);
    // typos find the ingredient when nothing else matches (usability test, section 3)
    expect(catalog.search('zwibel')[0]?.id).toBe('onion');
    expect(catalog.search('kartofeln').map((i) => i.id)).toContain('potato');
    expect(catalog.search('zucchini', 3).length).toBeLessThanOrEqual(3);
  });
});

describe('IngredientCatalog.closest (typos)', () => {
  it('finds the ingredient for small typos', () => {
    expect(catalog.closest('zwibel')?.id).toBe('onion');
    expect(catalog.closest('Kartofeln')?.id).toBe('potato');
    expect(catalog.closest('Zuchini')?.id).toBe('zucchini');
  });
  it('gives up on short words, phrases and words far away', () => {
    expect(catalog.closest('ei')).toBeUndefined();
    expect(catalog.closest('rote zwibel')).toBeUndefined();
    expect(catalog.closest('qwertzuiop')).toBeUndefined();
  });
  it('edit distance counts swaps as one edit', () => {
    expect(editDistance('zwiebel', 'zwibel')).toBe(1);
    expect(editDistance('ab', 'ba')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});

describe('ingredient families', () => {
  it('only name catalog ids, each id in one family', () => {
    const ids = ingredientFamilies.flat();
    expect(ids.filter((id) => !catalog.get(id))).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
