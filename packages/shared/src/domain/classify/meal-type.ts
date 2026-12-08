import type { Classifier } from '../../contracts/classifier';
import { countKeywords, foldForMatch, hasKeyword } from './match';

interface MealRule {
  id: string;
  /** keywords with weights per field are applied below; order = tie-break priority */
  keywords: string[];
}

const RULES: MealRule[] = [
  { id: 'breakfast', keywords: ['frühstück', 'breakfast', 'brunch', 'porridge', 'overnight oats', 'müsli', 'muesli', 'granola', 'pancake', 'pfannkuchen', 'waffel', 'waffle', 'rührei', 'omelett', 'omelette', 'french toast', 'avocado toast', 'brötchen aufstrich', 'smoothie bowl', 'haferbrei', 'crepes', 'crêpes', 'eierkuchen', 'shakshuka', 'bircher'] },
  { id: 'soup', keywords: ['suppe', 'soup', 'brühe', 'broth', 'chowder', 'gazpacho', 'minestrone', 'bisque', 'eintopf', 'stew', 'ramen', 'pho', 'kaltschale', 'velouté', 'cremesuppe', 'dal'] },
  { id: 'salad', keywords: ['salat', 'salad', 'coleslaw', 'slaw', 'rohkost', 'tabouleh', 'fattoush', 'bowl salat'] },
  { id: 'baking', keywords: ['backen', 'kuchen', 'torte', 'brot', 'brötchen', 'muffin', 'cupcake', 'cookie', 'kekse', 'plätzchen', 'brownie', 'scones', 'focaccia', 'zopf', 'hefeteig', 'bread', 'cake', 'pie', 'tarte', 'strudel', 'gebäck', 'blätterteig', 'mürbeteig', 'sauerteig', 'baguette', 'croissant', 'pizza', 'flammkuchen', 'quiche', 'cheesecake', 'banana bread', 'bagel', 'donut', 'waffeln'] },
  { id: 'dessert', keywords: ['dessert', 'nachtisch', 'nachspeise', 'pudding', 'mousse', 'tiramisu', 'panna cotta', 'eis', 'eiscreme', 'ice cream', 'sorbet', 'parfait', 'kompott', 'crumble', 'cheesecake', 'brownie', 'schokolade', 'creme brulee', 'crème brûlée', 'süßspeise', 'milchreis', 'grießbrei', 'kaiserschmarrn', 'trifle', 'tarte', 'torte', 'kuchen', 'cake', 'pie'] },
  { id: 'drink', keywords: ['getränk', 'drink', 'smoothie', 'shake', 'limonade', 'lemonade', 'tee', 'kaffee', 'latte', 'cocktail', 'punsch', 'glühwein', 'lassi', 'eistee', 'sangria', 'bowle', 'kakao', 'chai', 'mocktail', 'spritz'] },
  { id: 'snack', keywords: ['snack', 'chips', 'riegel', 'energy balls', 'energy bites', 'dip', 'hummus', 'aufstrich', 'popcorn', 'cracker', 'nuggets', 'bites', 'fingerfood', 'häppchen', 'trail mix', 'nussmischung', 'guacamole', 'bruschetta', 'tapas', 'pommes', 'fries', 'wedges', 'falafel', 'frühlingsrollen', 'spring rolls', 'samosa', 'pakora', 'party'] },
  { id: 'side', keywords: ['beilage', 'side dish', 'side', 'kartoffelpüree', 'püree', 'bratkartoffeln', 'ofenkartoffeln', 'pommes', 'knödel', 'spätzle', 'rotkohl', 'sauerkraut', 'reis als', 'gemüsebeilage', 'kartoffelgratin', 'kroketten', 'couscous', 'polenta', 'stampf', 'gemüse vom blech', 'roasted vegetables', 'mashed', 'rosti', 'rösti'] },
  { id: 'main', keywords: ['hauptgericht', 'hauptspeise', 'main course', 'main dish', 'dinner', 'abendessen', 'mittagessen', 'lunch', 'pasta', 'nudeln', 'curry', 'auflauf', 'eintopf', 'risotto', 'burger', 'pizza', 'lasagne', 'schnitzel', 'steak', 'bowl', 'gulasch', 'pfanne', 'ofengericht', 'tacos', 'wrap', 'quiche', 'chili', 'spaghetti', 'gratin', 'braten', 'filet', 'gnocchi', 'wok', 'bolognese', 'enchilada', 'burrito', 'sushi', 'ragout', 'frikadellen', 'roulade'] },
];

/** Savoury/breakfast "…kuchen" words that must not count as cake. */
const SAVOURY_KUCHEN = /pfann?e?kuchen|eierkuchen|reibekuchen|kartoffelkuchen|zwiebelkuchen|flammkuchen|hefekuchen herzhaft/g;

const WEIGHTS = { title: 3, tags: 2, description: 0.5 } as const;
const THRESHOLD = 2;

/**
 * Meal type(s) from title, source category hints, tags and keywords:
 * breakfast | main | side | salad | soup | dessert | baking | snack | drink. At most two types.
 * Falls back to the ingredient list for baked goods (flour + raising agent) and returns nothing without evidence.
 */
export const mealTypeClassifier: Classifier = {
  id: 'meal-type-keywords',
  order: 40,
  classify(input) {
    const fields = {
      title: foldForMatch(input.title),
      tags: foldForMatch([...input.tags, ...(input.categoryHints ?? [])].join(' ')),
      description: foldForMatch(input.description ?? ''),
    };
    const scores = new Map<string, number>();
    for (const rule of RULES) {
      let s = 0;
      for (const [field, w] of Object.entries(WEIGHTS) as [keyof typeof WEIGHTS, number][]) {
        const text = rule.id === 'baking' || rule.id === 'dessert' ? fields[field].replace(SAVOURY_KUCHEN, ' ') : fields[field];
        s += Math.min(2, countKeywords(text, rule.keywords)) * w;
      }
      if (s > 0) scores.set(rule.id, s);
    }

    // ingredient hints for baking
    const ing = foldForMatch(input.ingredients.map((i) => i.raw).join(' '));
    const flour = hasKeyword(ing, 'mehl') || hasKeyword(ing, 'flour');
    const raising = ['backpulver', 'baking powder', 'hefe', 'yeast', 'natron', 'baking soda'].some((k) => hasKeyword(ing, k));
    if (flour && raising) scores.set('baking', (scores.get('baking') ?? 0) + 2.5);

    // a salad/soup in the title wins over the generic "main"
    if (scores.has('salad') || scores.has('soup')) scores.delete('main');
    // "cake" style recipes are baking first; keep dessert as second
    const ranked = [...scores.entries()]
      .filter(([, s]) => s >= THRESHOLD)
      .sort((a, b) => b[1] - a[1] || RULES.findIndex((r) => r.id === a[0]) - RULES.findIndex((r) => r.id === b[0]));
    if (!ranked.length) return {};
    const best = ranked[0]![1];
    const mealType = ranked.filter(([, s]) => s >= best * 0.6).slice(0, 2).map(([id]) => id);
    return { mealType };
  },
};
