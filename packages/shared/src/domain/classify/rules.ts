import { cuisines } from '../../../config/cuisines';
import type { Classifier, ClassifierInput } from '../../contracts/classifier';
import { countKeywords, foldForMatch, hasKeyword } from './match';
import { deriveDiet } from './diet';
import { mealTypeClassifier } from './meal-type';

export const dietClassifier: Classifier = {
  id: 'diet-from-ingredients',
  order: 10,
  classify(input, ctx) {
    return { diet: deriveDiet(input.ingredients, ctx.ingredient) };
  },
};

/** Specific cuisines beat their umbrella cuisine when they have a solid score. */
const UMBRELLA: Record<string, string[]> = {
  asian: ['thai', 'japanese', 'chinese', 'korean', 'vietnamese'],
  mediterranean: ['italian', 'spanish', 'french', 'oriental', 'african'],
};
const MIN_SCORE = 1.5;
const HINT_BONUS = 6;

function inputFields(input: ClassifierInput) {
  return {
    title: foldForMatch(input.title),
    tags: foldForMatch([...input.tags, ...(input.categoryHints ?? [])].join(' ')),
    description: foldForMatch(input.description ?? ''),
    ingredients: foldForMatch(input.ingredients.map((i) => i.raw).join(' ')),
    steps: foldForMatch(input.steps.join(' ')),
  };
}

/**
 * Cuisine from keywords (config/cuisines.ts). Weights: title 4, tags/category 3, description 1.5,
 * ingredients 1, steps 0.5 per matching keyword (weak keywords count 0.5×). Hints delivered by the source
 * (`cuisineHints`, e.g. schema.org recipeCuisine) add +6 per cuisine they mention.
 */
export const cuisineClassifier: Classifier = {
  id: 'cuisine-keywords',
  order: 20,
  classify(input, ctx) {
    const f = inputFields(input);
    const hints = (input.cuisineHints ?? []).map(foldForMatch).filter(Boolean);
    const weights = { title: 4, tags: 3, description: 1.5, ingredients: 1, steps: 0.5 } as const;
    const scores = new Map<string, number>();
    for (const c of cuisines) {
      if (c.id === 'other' || !ctx.cuisineIds.includes(c.id)) continue;
      let score = 0;
      for (const [field, w] of Object.entries(weights) as [keyof typeof weights, number][]) {
        score += countKeywords(f[field], c.keywords) * w;
        score += countKeywords(f[field], c.weakKeywords ?? []) * w * 0.5;
      }
      const names = [c.id, c.label, ...c.keywords.slice(0, 2)];
      for (const h of hints) {
        if (names.some((n) => hasKeyword(h, n)) || c.keywords.some((k) => foldForMatch(k) === h)) score += HINT_BONUS;
      }
      if (score > 0) scores.set(c.id, score);
    }
    let best: [string, number] | undefined;
    for (const [id, s] of scores) if (s >= MIN_SCORE && (!best || s > best[1])) best = [id, s];
    if (!best) return {};
    const specifics = UMBRELLA[best[0]];
    if (specifics) {
      const spec = specifics.map((id) => [id, scores.get(id) ?? 0] as const).filter(([, s]) => s >= 3).sort((a, b) => b[1] - a[1])[0];
      if (spec) return { cuisine: spec[0] };
    }
    return { cuisine: best[0] };
  },
};

const COLD_TITLE = [
  'kalt', 'kalte', 'kalter', 'kaltes', 'cold', 'gazpacho', 'overnight', 'no-bake', 'no bake', 'ohne backen', 'smoothie', 'eis', 'eiscreme', 'ice cream', 'sorbet', 'granita',
  'parfait', 'tiramisu', 'carpaccio', 'tatar', 'ceviche', 'sushi', 'poke', 'müsli', 'muesli', 'granola', 'joghurt', 'yogurt', 'hummus', 'guacamole', 'pesto', 'dressing', 'dip',
  'aufstrich', 'spread', 'kaltschale', 'vichyssoise', 'chia', 'mousse', 'panna cotta', 'cheesecake', 'tzatziki', 'raita', 'limonade', 'eistee', 'iced', 'cocktail', 'rohkost', 'slaw',
  'sandwich', 'wrap', 'vitello tonnato', 'pudding', 'trifle', 'frozen', 'tonnato', 'bowl smoothie', 'acai', 'açaí', 'caprese',
];
const NO_BAKE = ['no-bake', 'no bake', 'ohne backen', 'ohne backofen'];
const SALAD = ['salat', 'salad'];
const WARM_SALAD = ['warm', 'warmer', 'warme', 'lauwarm', 'lauwarmer', 'gebraten', 'gebratene', 'gebratenem', 'roasted', 'gegrillt', 'gegrillte', 'grilled', 'ofen', 'überbacken', 'geschmort', 'crispy', 'hot'];
const HOT_TITLE = [
  'suppe', 'soup', 'eintopf', 'stew', 'auflauf', 'gratin', 'curry', 'braten', 'pfanne', 'ofen', 'geschmort', 'gebacken', 'gekocht', 'gegrillt', 'grilled', 'roasted', 'pasta', 'nudeln',
  'spaghetti', 'risotto', 'pizza', 'lasagne', 'burger', 'schnitzel', 'steak', 'chili', 'gulasch', 'kartoffeln', 'reis', 'kuchen', 'brot', 'pancake', 'pfannkuchen', 'waffel', 'muffin',
  'brownie', 'cookie', 'quiche', 'tarte', 'knödel', 'spätzle', 'gnocchi', 'wok', 'ramen', 'porridge', 'shakshuka', 'omelett', 'rührei', 'glühwein', 'punsch', 'heiß', 'heisse', 'heiße', 'warm',
  'lauwarm', 'gebraten', 'bake', 'baked', 'fried', 'braised', 'tacos', 'enchilada', 'quesadilla', 'dal', 'bolognese', 'ragout', 'ragù', 'frittata', 'pie',
];
const HOT_STEPS = [
  'erhitzen', 'anbraten', 'dünsten', 'garen', 'kochen', 'köcheln', 'braten', 'backen', 'ofen', 'vorheizen', 'pfanne', 'topf', 'grillen', 'rösten', 'frittieren', 'schmoren', 'blanchieren',
  'bake', 'roast', 'fry', 'simmer', 'boil', 'oven', 'preheat', 'sauté', 'saute', 'grill', 'toast', 'steam', 'heat', 'sear', 'broil', 'pan', 'stew', 'saucepan', 'skillet',
];
const COLD_STEPS = ['kalt stellen', 'kühl stellen', 'kühlschrank', 'kuehlschrank', 'fridge', 'refrigerat', 'chill', 'über nacht', 'overnight', 'einfrieren', 'freeze', 'gefrierschrank', 'durchziehen', 'ziehen lassen', 'marinate'];

/**
 * Hot or cold: decided from the title first (salad, smoothie, dip … vs soup, pasta, bake …),
 * then tags and typical cooking verbs in the steps. Returns nothing when there is no evidence.
 */
export const temperatureClassifier: Classifier = {
  id: 'temperature-keywords',
  order: 30,
  classify(input) {
    const f = inputFields(input);
    const titleAndTags = `${f.title} ${f.tags}`;
    if (countKeywords(titleAndTags, NO_BAKE) > 0) return { temperature: 'cold' };
    if (countKeywords(f.title, SALAD) > 0) {
      return { temperature: countKeywords(titleAndTags, WARM_SALAD) > 0 ? 'hot' : 'cold' };
    }
    let cold = countKeywords(f.title, COLD_TITLE) * 3 + countKeywords(f.tags, COLD_TITLE) * 2 + countKeywords(f.steps, COLD_STEPS);
    const hot = countKeywords(f.title, HOT_TITLE) * 3 + countKeywords(f.tags, HOT_TITLE) * 2 + countKeywords(f.steps, HOT_STEPS);
    if (f.steps && countKeywords(f.steps, HOT_STEPS) === 0) cold += 1;
    if (cold === hot) return {};
    return { temperature: cold > hot ? 'cold' : 'hot' };
  },
};

export const defaultClassifiers: Classifier[] = [dietClassifier, cuisineClassifier, temperatureClassifier, mealTypeClassifier];
