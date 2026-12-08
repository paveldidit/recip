import type { Ingredient } from '../../models/ingredient';
import type { RecipeIngredient } from '../../models/recipe';
import { foldText, normalizeIngredientName, singularCandidates } from '../ingredients/normalize';

/** Parts that may follow an ingredient inside a German compound ("Zwiebelwürfel", "Tomatenmark" is not one). */
const COMPOUND_SUFFIXES = [
  'wuerfel', 'scheiben', 'scheibe', 'stuecke', 'stueck', 'ringe', 'streifen', 'spalten', 'viertel', 'haelften', 'blaetter', 'blatt', 'mischung', 'masse', 'pueree', 'brei',
  'saft', 'schale', 'abrieb', 'stifte', 'raspel', 'schnitze', 'stuecken', 'hack', 'mus', 'sauce', 'sosse', 'mix', 'creme',
];

interface NameVariant {
  words: string[];
  /** 3 = full name, 2 = last word of a multi-word name */
  weight: number;
}

function variantsOf(names: string[]): NameVariant[] {
  const out: NameVariant[] = [];
  const seen = new Set<string>();
  for (const n of names) {
    for (const key of [foldText(n), normalizeIngredientName(n)]) {
      if (key.length < 3 || seen.has(key)) continue;
      seen.add(key);
      const words = key.split(' ');
      out.push({ words, weight: 3 });
      const last = words[words.length - 1]!;
      if (words.length > 1 && last.length >= 5 && !seen.has(`last:${last}`)) {
        seen.add(`last:${last}`);
        out.push({ words: [last], weight: 2 });
      }
    }
  }
  return out;
}

function wordScore(stepWord: string, name: string): number {
  if (stepWord === name) return 3;
  if (singularCandidates(stepWord).includes(name) || singularCandidates(name).includes(stepWord)) return 2.5;
  if (name.length >= 4 && stepWord.startsWith(name)) {
    const rest = stepWord.slice(name.length);
    // plural/inflection endings: "zwiebeln", "tomaten"
    if (rest.length <= 2 && /^(e|n|en|s|er|es|ne)$/.test(rest)) return 2.5;
    if (COMPOUND_SUFFIXES.some((s) => rest === s || rest === `n${s}` || rest === `s${s}` || rest === `en${s}`)) return 1.5;
  }
  if (name.length >= 6 && stepWord.length - name.length >= 3 && stepWord.endsWith(name)) return 1.5;
  return 0;
}

/**
 * Returns the recipe ingredients that a step text mentions: by parsed name, catalog name or synonyms,
 * plural/inflected forms ("Zwiebeln"), the last word of multi-word names ("Zwiebel" for "rote Zwiebel")
 * and German compounds where the ingredient is head or tail ("Zwiebelwürfel", "Cherrytomaten").
 * When a word fits several ingredients, the most specific (best score, then longest name) wins.
 */
export function ingredientsForStep(
  step: string,
  ingredients: RecipeIngredient[],
  lookup: (id: string) => Ingredient | undefined,
): RecipeIngredient[] {
  const folded = foldText(step).replace(/-/g, ' ');
  if (!folded) return [];
  const stepWords = folded.split(' ').filter(Boolean);
  const padded = ` ${folded} `;

  const candidates = ingredients.map((ing) => {
    const names = [ing.name ?? ''];
    const cat = ing.ingredientId ? lookup(ing.ingredientId) : undefined;
    if (cat) names.push(cat.name, ...cat.synonyms);
    return { ing, variants: variantsOf(names.filter(Boolean)) };
  });

  // best (score, specificity) per step word index
  const best: { score: number; len: number; owners: Set<number> }[] = stepWords.map(() => ({ score: 0, len: 0, owners: new Set<number>() }));
  const hit = new Set<number>();
  candidates.forEach(({ variants }, idx) => {
    for (const v of variants) {
      if (v.words.length > 1) {
        const phrase = ` ${v.words.join(' ')}`;
        if (padded.includes(`${phrase} `) || padded.includes(`${phrase}n `) || padded.includes(`${phrase}en `) || padded.includes(`${phrase}e `)) hit.add(idx);
        continue;
      }
      const name = v.words[0]!;
      stepWords.forEach((w, wi) => {
        const s = wordScore(w, name) * (v.weight === 2 ? 0.9 : 1);
        if (s <= 0) return;
        const b = best[wi]!;
        if (s > b.score || (s === b.score && name.length > b.len)) {
          b.score = s;
          b.len = name.length;
          b.owners = new Set([idx]);
        } else if (s === b.score && name.length === b.len) b.owners.add(idx);
      });
    }
  });
  for (const b of best) for (const o of b.owners) hit.add(o);
  return candidates.filter((_, i) => hit.has(i)).map((c) => c.ing);
}
