import type { Recipe, RecipeView } from '@recip/shared';

const dishes = ['Pasta', 'Curry', 'Suppe', 'Salat', 'Auflauf', 'Eintopf', 'Risotto', 'Pfanne', 'Bowl', 'Gratin'];
const extras = ['mit Zucchini', 'mit Linsen', 'mit Feta', 'mit Tomaten', 'mit Pilzen', 'mit Kürbis', 'mit Spinat', 'mit Kichererbsen'];
const cuisineIds = ['italian', 'indian', 'german', 'asian', 'mexican', 'oriental', 'french'];
const ingredientNames = ['Zucchini', 'Zwiebel', 'Knoblauch', 'Tomaten', 'Feta', 'Linsen', 'Reis', 'Nudeln', 'Spinat', 'Kürbis'];

/** Invented recipes for list performance tests and the dev seed (no real content). */
export function generateRecipes(n: number): Recipe[] {
  const out: Recipe[] = [];
  for (let i = 0; i < n; i++) {
    const title = `${dishes[i % dishes.length]} ${extras[(i * 7) % extras.length]} ${i}`;
    const ings = [0, 3, 5].map((k) => ingredientNames[(i + k) % ingredientNames.length]!);
    out.push({
      id: `gen-${i}`,
      updatedAt: `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}.000Z`,
      title,
      language: 'de',
      servings: 2 + (i % 3) * 2,
      prepTimeMin: 10 + (i % 5) * 5,
      totalTimeMin: 20 + (i % 9) * 10,
      ingredients: ings.map((name, k) => ({ raw: `${100 + k * 50} g ${name}`, name, amount: 100 + k * 50, unit: 'g' })),
      steps: ['Alles vorbereiten.', 'Zusammen 10 Minuten garen.', 'Abschmecken.'],
      diet: i % 4 === 0 ? 'vegan' : i % 4 === 1 ? 'vegetarian' : 'meat',
      cuisine: cuisineIds[i % cuisineIds.length]!,
      temperature: i % 6 === 0 ? 'cold' : 'hot',
      tags: [i % 2 ? 'schnell' : 'Wochenende'],
      createdAt: `2026-01-${String((i % 28) + 1).padStart(2, '0')}T10:00:00.000Z`,
    });
  }
  return out;
}

export function generateViews(n: number): RecipeView[] {
  return generateRecipes(n).map((recipe, i) => ({
    recipe,
    isFavorite: i % 10 === 0,
    ...(i % 3 === 0 ? { avgRating: 3 + (i % 3) } : {}),
    cookCount: i % 4,
    collectionIds: i % 5 === 0 ? ['c1'] : [],
  }));
}
