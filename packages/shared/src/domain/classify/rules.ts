import { cuisines } from '../../../config/cuisines';
import type { Classifier } from '../../contracts/classifier';
import { foldText } from '../ingredients/normalize';
import { deriveDiet } from './diet';

export const dietClassifier: Classifier = {
  id: 'diet-from-ingredients',
  order: 10,
  classify(input, ctx) {
    return { diet: deriveDiet(input.ingredients, ctx.ingredient) };
  },
};

export const cuisineClassifier: Classifier = {
  id: 'cuisine-keywords',
  order: 20,
  classify(input, ctx) {
    const hay = foldText(
      [input.title, input.description ?? '', ...(input.cuisineHints ?? []), ...input.tags, ...input.ingredients.map((i) => i.raw)].join(' '),
    );
    let best: { id: string; score: number } | undefined;
    for (const c of cuisines) {
      if (!ctx.cuisineIds.includes(c.id)) continue;
      let score = 0;
      for (const k of c.keywords) {
        const fk = foldText(k);
        if (fk && new RegExp(`\\b${fk}\\b`).test(hay)) score += hay.includes(foldText(input.title)) && foldText(input.title).includes(fk) ? 3 : 1;
      }
      if ((input.cuisineHints ?? []).some((h) => c.keywords.map(foldText).includes(foldText(h)))) score += 5;
      if (score > 0 && (!best || score > best.score)) best = { id: c.id, score };
    }
    return best ? { cuisine: best.id } : {};
  },
};

const COLD_WORDS = ['salat', 'salad', 'smoothie', 'overnight', 'bowl', 'dip', 'aufstrich', 'spread', 'carpaccio', 'tatar', 'gazpacho', 'eis', 'ice cream', 'tiramisu', 'no-bake', 'no bake', 'sandwich', 'wrap', 'sushi', 'muesli', 'müsli', 'granola', 'hummus', 'guacamole', 'pesto', 'dressing', 'joghurt', 'quark'];
const HOT_WORDS = ['backen', 'braten', 'kochen', 'köcheln', 'garen', 'ofen', 'pfanne', 'erhitzen', 'anbraten', 'dünsten', 'bake', 'roast', 'fry', 'simmer', 'boil', 'oven', 'pan', 'heat', 'sauté', 'saute', 'grill'];

export const temperatureClassifier: Classifier = {
  id: 'temperature-keywords',
  order: 30,
  classify(input) {
    const title = foldText(input.title);
    if (COLD_WORDS.some((w) => title.includes(foldText(w)))) return { temperature: 'cold' };
    const steps = foldText(input.steps.join(' '));
    const hot = HOT_WORDS.filter((w) => steps.includes(foldText(w))).length;
    return { temperature: hot > 0 ? 'hot' : 'cold' };
  },
};

export const defaultClassifiers: Classifier[] = [dietClassifier, cuisineClassifier, temperatureClassifier];
