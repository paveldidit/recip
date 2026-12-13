import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import {
  IngredientCatalog,
  buildIngredient,
  cuisines,
  deriveDietInfo,
  defaultClassifiers,
  ingredientsForStep,
  runClassifiers,
  type ClassifierInput,
  type Ingredient,
  type RecipeIngredient,
} from '../src';

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const ctx = { ingredient: (id: string) => catalog.get(id), cuisineIds: cuisines.map((c) => c.id) };

function input(partial: Partial<ClassifierInput> & { title: string }): ClassifierInput {
  return { ingredients: [], steps: [], tags: [], language: 'de', ...partial };
}
const run = (i: ClassifierInput) => runClassifiers(defaultClassifiers, i, ctx);

describe('cuisine classifier', () => {
  it.each([
    [{ title: 'Spaghetti Carbonara' }, 'italian'],
    [{ title: 'Spargelrisotto mit Parmesan' }, 'italian'],
    [{ title: 'Pad Thai mit Garnelen' }, 'thai'],
    [{ title: 'Grünes Curry mit Kokosmilch' }, 'thai'],
    [{ title: 'Chana Masala' }, 'indian'],
    [{ title: 'Linsen-Dal mit Naan' }, 'indian'],
    [{ title: 'Gemüsecurry' }, 'indian'],
    [{ title: 'Miso Ramen' }, 'japanese'],
    [{ title: 'Kimchi Jjigae' }, 'korean'],
    [{ title: 'Bibimbap Bowl' }, 'korean'],
    [{ title: 'Falafel mit Hummus' }, 'oriental'],
    [{ title: 'Shakshuka' }, 'oriental'],
    [{ title: 'Bean Burrito Bowl' }, 'mexican'],
    [{ title: 'Quiche Lorraine' }, 'french'],
    [{ title: 'Paella mit Gemüse' }, 'spanish'],
    [{ title: 'Käsespätzle' }, 'german'],
    [{ title: 'Kartoffelpuffer mit Apfelmus' }, 'german'],
    [{ title: 'Veggie Burger' }, 'american'],
    [{ title: 'Pho Bo' }, 'vietnamese'],
    [{ title: 'Kung Pao Tofu' }, 'chinese'],
    [{ title: 'Tajine mit Aprikosen' }, 'african'],
    [{ title: 'Tzatziki und Gyros' }, 'mediterranean'],
  ] as [Partial<ClassifierInput> & { title: string }, string][])('%j → %s', (partial, cuisine) => {
    expect(run(input(partial)).cuisine).toBe(cuisine);
  });

  it('weights source hints strongly', () => {
    expect(run(input({ title: 'Feierabend-Pfanne', cuisineHints: ['Italian'] })).cuisine).toBe('italian');
    expect(run(input({ title: 'Nudeln mit Pesto', cuisineHints: ['Thai'] })).cuisine).toBe('thai');
    expect(run(input({ title: 'Reispfanne', cuisineHints: ['Asiatisch'] })).cuisine).toBe('asian');
  });

  it('prefers a specific cuisine over its umbrella', () => {
    expect(run(input({ title: 'Thai Wok mit Gemüse', cuisineHints: ['Asian'] })).cuisine).toBe('thai');
  });

  it('uses ingredients and stays quiet without evidence', () => {
    const ings: RecipeIngredient[] = ['2 TL Garam Masala', '200 g Paneer', '1 EL Ghee'].map((l) => buildIngredient(l, catalog));
    expect(run(input({ title: 'Abendessen', ingredients: ings })).cuisine).toBe('indian');
    expect(run(input({ title: 'Lieblingsessen' })).cuisine).toBeUndefined();
  });

  it('respects the allowed cuisine ids', () => {
    const r = runClassifiers(defaultClassifiers, input({ title: 'Spaghetti Carbonara' }), { ...ctx, cuisineIds: ['german'] });
    expect(r.cuisine).toBeUndefined();
  });
});

describe('temperature classifier', () => {
  it.each([
    [{ title: 'Griechischer Salat' }, 'cold'],
    [{ title: 'Overnight Oats mit Beeren' }, 'cold'],
    [{ title: 'Mango Smoothie' }, 'cold'],
    [{ title: 'Hummus' }, 'cold'],
    [{ title: 'Gazpacho' }, 'cold'],
    [{ title: 'Erdbeer-No-Bake-Kuchen' }, 'cold'],
    [{ title: 'Tiramisu' }, 'cold'],
    [{ title: 'Warmer Linsensalat' }, 'hot'],
    [{ title: 'Salat mit gebratenem Halloumi' }, 'hot'],
    [{ title: 'Tomatensuppe' }, 'hot'],
    [{ title: 'Spaghetti Bolognese' }, 'hot'],
    [{ title: 'Apfelkuchen', steps: ['Ofen auf 180 Grad vorheizen.', 'Backen.'] }, 'hot'],
    [{ title: 'Unbekannt', steps: ['Zwiebeln in der Pfanne anbraten.', 'Köcheln lassen.'] }, 'hot'],
    [{ title: 'Unbekannt', steps: ['Alles mischen und 2 Stunden in den Kühlschrank stellen.'] }, 'cold'],
  ] as [Partial<ClassifierInput> & { title: string }, string][])('%j → %s', (partial, temperature) => {
    expect(run(input(partial)).temperature).toBe(temperature);
  });

  it('makes no guess without evidence', () => {
    expect(run(input({ title: 'Etwas Leckeres' })).temperature).toBeUndefined();
  });
});

describe('meal type classifier', () => {
  it.each([
    [{ title: 'Linsensuppe' }, ['soup']],
    [{ title: 'Kartoffelsalat' }, ['salad']],
    [{ title: 'Pancakes mit Ahornsirup' }, ['breakfast']],
    [{ title: 'Pfannkuchen' }, ['breakfast']],
    [{ title: 'Overnight Oats' }, ['breakfast']],
    [{ title: 'Schokoladenmousse' }, ['dessert']],
    [{ title: 'Spaghetti Bolognese' }, ['main']],
    [{ title: 'Mango Lassi' }, ['drink']],
    [{ title: 'Hummus Dip' }, ['snack']],
    [{ title: 'Bratkartoffeln' }, ['side']],
    [{ title: 'Rührkuchen' }, ['baking', 'dessert']],
    [{ title: 'Irgendwas', categoryHints: ['Beilage'] }, ['side']],
    [{ title: 'Irgendwas', categoryHints: ['Dessert'] }, ['dessert']],
    [{ title: 'Irgendwas', tags: ['Frühstück'] }, ['breakfast']],
  ] as [Partial<ClassifierInput> & { title: string }, string[]][])('%j → %j', (partial, mealType) => {
    expect(run(input(partial)).mealType).toEqual(mealType);
  });

  it('detects baking from the ingredient list', () => {
    const ings = ['300 g Mehl', '1 Pck. Backpulver', '3 Eier'].map((l) => buildIngredient(l, catalog));
    expect(run(input({ title: 'Omas Rezept', ingredients: ings })).mealType).toEqual(['baking']);
  });

  it('suggests nothing without evidence', () => {
    expect(run(input({ title: 'Omas Rezept' })).mealType).toBeUndefined();
  });

  it('is part of the default classifiers', () => {
    expect(defaultClassifiers.map((c) => c.id)).toContain('meal-type-keywords');
  });
});

describe('diet classifier', () => {
  it('uses the strictest ingredient diet and ignores optional ones', () => {
    const veggie = ['2 Eier', '200 g Mehl', '1 Prise Salz'].map((l) => buildIngredient(l, catalog));
    expect(run(input({ title: 'x', ingredients: veggie })).diet).toBe('vegetarian');
    const meat = [...veggie, buildIngredient('100 g Speck', catalog)];
    expect(run(input({ title: 'x', ingredients: meat })).diet).toBe('meat');
    const opt = [buildIngredient('200 g Tofu', catalog), { ...buildIngredient('Speck', catalog), optional: true }];
    expect(run(input({ title: 'x', ingredients: opt })).diet).toBe('vegan');
  });
});

describe('deriveDietInfo', () => {
  const lookup = (id: string) => catalog.get(id);
  const line = (raw: string, extra: Partial<RecipeIngredient> = {}): RecipeIngredient => ({ raw, name: raw, ...extra });

  it('marks a vegan result as unsure when a required ingredient is unknown', () => {
    const info = deriveDietInfo([buildIngredient('2 Tomaten', catalog), line('Zauberwurzel')], lookup);
    expect(info).toEqual({ diet: 'vegan', unknown: ['Zauberwurzel'], unsure: true });
  });

  it('is not unsure when a known ingredient already makes it meat', () => {
    const info = deriveDietInfo([buildIngredient('100 g Speck', catalog), line('Zauberwurzel')], lookup);
    expect(info.diet).toBe('meat');
    expect(info.unsure).toBe(false);
  });

  it('ignores optional ingredients, known or unknown', () => {
    const info = deriveDietInfo(
      [
        buildIngredient('2 Tomaten', catalog),
        { ...buildIngredient('Speck', catalog), optional: true },
        line('Zauberwurzel', { optional: true }),
      ],
      lookup,
    );
    expect(info).toEqual({ diet: 'vegan', unknown: [], unsure: false });
  });

  it('uses match for lines without catalog id', () => {
    const match = (name: string) => catalog.match(name)?.ingredient;
    const info = deriveDietInfo([line('Lachs'), line('Tomaten')], lookup, match);
    expect(info).toEqual({ diet: 'pescatarian', unknown: [], unsure: false });
  });
});

describe('ingredientsForStep', () => {
  const ings: RecipeIngredient[] = [
    '2 Zwiebeln',
    '300 g Cherrytomaten',
    '1 EL Tomatenmark',
    '200 g Reis',
    '3 EL Olivenöl',
    '1 Bund Petersilie',
    '2 rote Zwiebeln',
    '1 Zucchini',
    '1 Dose Kichererbsen',
    'Salz',
  ].map((l) => buildIngredient(l, catalog));
  const names = (step: string, list = ings) => ingredientsForStep(step, list, (id) => catalog.get(id)).map((i) => i.ingredientId);

  it('finds ingredients by name, plural and synonym', () => {
    expect(names('Die Kichererbsen abgießen.')).toContain('chickpeas');
    expect(names('Zucchini in Scheiben schneiden.')).toContain('zucchini');
    expect(names('Das Olivenöl erhitzen.')).toContain('olive-oil');
    expect(names('Mix the chickpeas with the oil.', [buildIngredient('1 can chickpeas', catalog, { language: 'en' })])).toEqual(['chickpeas']);
  });

  it('finds ingredients inside German compounds', () => {
    expect(names('Die Zwiebelwürfel glasig dünsten.')).toContain('onion');
    expect(names('Die Cherrytomaten halbieren.')).toContain('cherry-tomato');
    expect(names('Petersilienblätter hacken.')).not.toContain('onion');
  });

  it('prefers the most specific ingredient', () => {
    const r = names('Das Tomatenmark anrösten.');
    expect(r).toContain('tomato-paste');
    expect(r).not.toContain('cherry-tomato');
    const onions = names('Rote Zwiebeln in Ringe schneiden.');
    expect(onions).toContain('red-onion');
  });

  it('reads hyphenated names as one phrase (F15)', () => {
    const list = ['200 g Shiitake-Pilze', '250 g Champignons'].map((l) => buildIngredient(l, catalog));
    expect(names('Die Shiitake-Pilze in Streifen schneiden.', list)).toEqual(['shiitake']);
    expect(names('Die Pilze putzen.', list)).toEqual(['mushroom']);
    const unknown = [buildIngredient('2 Mini-Gurkchen', catalog)];
    expect(ingredientsForStep('Die Mini-Gurkchen halbieren.', unknown, (id) => catalog.get(id))).toHaveLength(1);
  });

  it('does not invent matches', () => {
    expect(names('Alles gut vermischen und 10 Minuten ruhen lassen.')).toEqual([]);
    expect(names('')).toEqual([]);
    expect(names('Den Reiskocher einschalten.')).not.toContain('onion');
  });

  it('does not use form or preparation words of synonyms as search terms', () => {
    const list = ['30 g Butter', '2 Süßkartoffeln', '1 EL Olivenöl', '100 ml Weißwein', 'Pfeffer'].map((l) => buildIngredient(l, catalog));
    // "butter in stücken" must not turn into the search term "stücken"
    expect(names('Süßkartoffel schälen und in Stücke schneiden.', list)).toEqual(['sweet-potato']);
    // "olivenöl zum braten", "weißwein zum ablöschen", "pfeffer gemahlen"
    expect(names('Die Pfanne zum Braten vorbereiten.', list)).toEqual([]);
    expect(names('Mit etwas Wasser ablöschen.', list)).toEqual([]);
    expect(names('Die Nüsse grob gemahlen dazugeben.', list)).toEqual([]);
    // the ingredient itself is still found
    expect(names('Die Butter in Stücken unterheben.', list)).toEqual(['butter']);
  });

  it('keeps the head noun of multi-word names', () => {
    const list = [buildIngredient('1 Butter in Stücken', catalog), { raw: '2 junge Möhren in Scheiben', name: 'junge Möhren in Scheiben' }];
    expect(names('Die Butter schmelzen.', list)).toEqual(['butter']);
    expect(ingredientsForStep('Die Möhren schälen.', list.slice(1), () => undefined)).toHaveLength(1);
    expect(ingredientsForStep('Die Scheiben anbraten.', list.slice(1), () => undefined)).toHaveLength(0);
  });

  it('falls back to the parsed name without catalog entry', () => {
    const custom: RecipeIngredient[] = [{ raw: '1 Pfirsichschorle', name: 'Quarkcreme' }];
    expect(ingredientsForStep('Die Quarkcreme verteilen.', custom, () => undefined)).toHaveLength(1);
  });

  it('does not take a staple from the end of a compound (U19)', () => {
    const list = ['100 g Zucker', '2 Eier'].map((l) => buildIngredient(l, catalog));
    expect(ingredientsForStep('Mit Puderzucker bestäuben.', list, (id) => catalog.get(id))).toEqual([]);
    expect(ingredientsForStep('Zucker und Eier verrühren.', list, (id) => catalog.get(id))).toHaveLength(2);
  });
});
