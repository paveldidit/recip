import type { Ingredient } from '../../models/ingredient';
import type { RecipeIngredient } from '../../models/recipe';
import { impliedIngredients } from '../../../config/implied-step-ingredients';
import { STOP_WORDS, foldText, normalizeIngredientName, singularCandidates } from '../ingredients/normalize';

/** Parts that may follow an ingredient inside a German compound ("Zwiebelwürfel", "Tomatenmark" is not one). */
const COMPOUND_SUFFIXES = [
  'wuerfel', 'scheiben', 'scheibe', 'stuecke', 'stueck', 'ringe', 'streifen', 'spalten', 'viertel', 'haelften', 'blaetter', 'blatt', 'mischung', 'masse', 'pueree', 'brei',
  'saft', 'schale', 'abrieb', 'stifte', 'raspel', 'schnitze', 'stuecken', 'hack', 'mus', 'sauce', 'sosse', 'mix', 'creme',
];

/**
 * Words that start a trailing phrase in an ingredient name: "Butter in Stücken", "Olivenöl zum Braten",
 * "clove of garlic". Everything from such a word on describes form or use, not the ingredient.
 */
const PHRASE_STARTS = new Set(['in', 'im', 'zum', 'zur', 'zu', 'mit', 'ohne', 'fuer', 'aus', 'vom', 'von', 'am', 'nach', 'fuers', 'for', 'with', 'without']);

/** Nouns for form, cut and portion. They are never an ingredient on their own ("in Stücke schneiden"). */
const FORM_WORDS = new Set([
  'stueck', 'stuecke', 'stuecken', 'stueckchen', 'scheibe', 'scheiben', 'scheibchen', 'wuerfel', 'wuerfeln', 'wuerfelchen', 'streifen',
  'ringe', 'ringen', 'spalte', 'spalten', 'viertel', 'vierteln', 'haelfte', 'haelften', 'stifte', 'stiften', 'stuecks', 'raspeln', 'flocken',
  'knolle', 'knollen', 'bund', 'zehe', 'zehen', 'roeschen', 'blaetter', 'blatt', 'stange', 'stangen', 'stiele', 'stiel', 'schnitze', 'brocken',
  'pieces', 'piece', 'slices', 'slice', 'cubes', 'cube', 'chunks', 'chunk', 'strips', 'strip', 'rings', 'wedges', 'wedge', 'halves', 'quarters',
  'florets', 'floret', 'leaves', 'stalks', 'stalk', 'sticks', 'stick', 'cloves', 'clove', 'sprigs', 'sprig',
]);
/** Adjectives that follow the noun in product names: "Paprika edelsüß", "Honig flüssig", "Kakao ungesüßt". */
const TRAILING_ADJECTIVES = new Set([
  'dunkel', 'hell', 'scharf', 'mittelscharf', 'edelsuess', 'suess', 'einfach', 'doppelt', 'fertig', 'fluessig', 'cremig', 'kernig', 'wuerzig',
  'mager', 'natur', 'naturell', 'naturtrueb', 'neutral', 'geruchsneutral', 'trocken', 'halbtrocken', 'vegan', 'weiss', 'braun', 'steif',
  'instant', 'mittelalt', 'alt', 'light', 'classic', 'creamy', 'crunchy', 'entoelt', 'selbstgemacht', 'kaltgepresst', 'zerstossen', 'roh',
]);
const STOP_FOLDED = new Set([...STOP_WORDS].map(foldText));

/** Participles used after the noun: "gekocht", "gerebelt", "ungesüßt", "mariniert", "passiert". */
const isParticiple = (w: string) => w.length >= 6 && !w.endsWith('blatt') && (/^(un)?ge[a-z]+t$/.test(w) || /iert$/.test(w));

const isDescriptor = (w: string) => FORM_WORDS.has(w) || TRAILING_ADJECTIVES.has(w) || STOP_FOLDED.has(w) || isParticiple(w);

/**
 * The word that names the ingredient in a multi-word name, or undefined: cut at the first word of a trailing
 * phrase, drop form, preparation and participle words, take the last word left ("rote Zwiebel" → "zwiebel",
 * "Butter in Stücken" → "butter", "Pfeffer gemahlen" → "pfeffer"). English "x of y" names the ingredient after "of".
 */
export function headWord(words: string[]): string | undefined {
  if (words.length < 2) return undefined;
  const of = words.indexOf('of');
  let part = of >= 0 ? words.slice(of + 1) : words;
  const cut = part.findIndex((w, i) => i > 0 && PHRASE_STARTS.has(w));
  if (cut > 0) part = part.slice(0, cut);
  const rest = part.filter((w) => !isDescriptor(w));
  return rest[rest.length - 1];
}

interface NameVariant {
  words: string[];
  /** 3 = full name, 2 = head word of a multi-word name, 1 = one name of "A oder B" */
  weight: number;
  /** Singular forms of a one-word name. */
  singulars: string[];
}

function variantsOf(names: string[]): NameVariant[] {
  const out: NameVariant[] = [];
  const seen = new Set<string>();
  for (const n of names) {
    // hyphens as spaces, like the step text ("Shiitake-Pilze")
    const spaced = n.replace(/(\p{L})-(?=\p{L})/gu, '$1 ');
    const folded = foldText(spaced);
    for (const key of [folded, normalizeIngredientName(spaced)]) {
      if (key.length < 3 || seen.has(key)) continue;
      seen.add(key);
      const words = key.split(' ');
      out.push({ words, weight: 3, singulars: words.length === 1 ? singularCandidates(key) : [] });
      // only from the full text: normalising removes "zum"/"in" and would hide the start of a trailing phrase
      if (key !== folded) continue;
      const head = headWord(words);
      if (head && head.length >= 5 && !seen.has(head) && !seen.has(`head:${head}`)) {
        seen.add(`head:${head}`);
        out.push({ words: [head], weight: 2, singulars: singularCandidates(head) });
      }
    }
  }
  return out;
}

/**
 * "Zitronensaft oder Apfelessig" → a variant for each, only when both are one noun ("rote oder gelbe Paprika" is one
 * food). Weight 1: any other line for one of them wins, also "brauner Zucker". Not for "Öl" or "Salz", which the basics find (F48), and not
 * for very short names ("Ei" would fit "ein").
 */
function alternativesIn(name: string): NameVariant[] {
  const parts = name.split(/\s+oder\s+/);
  if (parts.length < 2 || !parts.every((p) => /^\p{Lu}[\p{L}-]*\p{L}$/u.test(p) && !isDescriptor(foldText(p)))) return [];
  return parts
    .filter((p) => !impliedIngredients.some((d) => p.match(d.words)))
    .map((p) => foldText(p).replace(/-/g, ' '))
    .filter((p) => p.length >= 3)
    .map((p) => {
      const words = p.split(' ');
      return { words, weight: 1, singulars: words.length === 1 ? singularCandidates(p) : [] };
    });
}

function wordScore(stepWord: string, stepSingulars: string[], name: string, nameSingulars: string[], staple = false): number {
  if (stepWord === name) return 3;
  if (stepSingulars.includes(name) || nameSingulars.includes(stepWord)) return 2.5;
  if (name.length >= 4 && stepWord.startsWith(name)) {
    const rest = stepWord.slice(name.length);
    // plural/inflection endings: "zwiebeln", "tomaten"
    if (rest.length <= 2 && /^(e|n|en|s|er|es|ne)$/.test(rest)) return 2.5;
    if (COMPOUND_SUFFIXES.some((s) => rest === s || rest === `n${s}` || rest === `s${s}` || rest === `en${s}`)) return 1.5;
  }
  // compound tail ("Cherrytomaten"); never for staples: "Puderzucker" is not "Zucker" (as in the catalog, decision 46)
  if (!staple && name.length >= 6 && stepWord.length - name.length >= 3 && stepWord.endsWith(name)) return 1.5;
  return 0;
}

const PHRASE_OWNER_SCORE = 4;
/** An exact name out of "A oder B" stays below an inflected head word of another line (2.5 * 0.9). */
const ALTERNATIVE_FACTOR = 0.7;

/** Marks the step words of every occurrence of a multi-word name as owned by that ingredient. */
function claimPhrase(stepWords: string[], words: string[], best: { score: number; len: number; owners: Set<number> }[], idx: number): void {
  const n = words.length;
  for (let i = 0; i + n <= stepWords.length; i++) {
    const fits = words.every((w, k) => {
      const sw = stepWords[i + k]!;
      return sw === w || (k === n - 1 && ['n', 'en', 'e'].some((e) => sw === w + e));
    });
    if (!fits) continue;
    for (let k = 0; k < n; k++) {
      const b = best[i + k]!;
      if (b.score > PHRASE_OWNER_SCORE) continue;
      if (b.score < PHRASE_OWNER_SCORE) {
        b.score = PHRASE_OWNER_SCORE;
        b.len = 0;
        b.owners = new Set();
      }
      b.owners.add(idx);
    }
  }
}

/**
 * Returns the recipe ingredients that a step text mentions: by parsed name, catalog name or synonyms,
 * plural/inflected forms ("Zwiebeln"), the head word of multi-word names ("Zwiebel" for "rote Zwiebel", never
 * a form or use word like "Stücken" in "Butter in Stücken", see {@link headWord})
 * and German compounds where the ingredient is head or tail ("Zwiebelwürfel", "Cherrytomaten").
 * When a word fits several ingredients, the most specific (best score, then longest name) wins.
 */
export function ingredientsForStep(
  step: string,
  ingredients: RecipeIngredient[],
  lookup: (id: string) => Ingredient | undefined,
): RecipeIngredient[] {
  return stepIngredientFinder(ingredients, lookup)(step);
}

/** {@link ingredientsForStep} for many texts of one recipe: the names of the ingredients are prepared once. */
export function stepIngredientFinder(ingredients: RecipeIngredient[], lookup: (id: string) => Ingredient | undefined): (text: string) => RecipeIngredient[] {
  const candidates = ingredients.map((ing) => {
    const names = [ing.name ?? ''];
    const cat = ing.ingredientId ? lookup(ing.ingredientId) : undefined;
    if (cat) names.push(cat.name, ...cat.synonyms);
    return {
      ing,
      staple: !!cat?.isStaple,
      variants: [...variantsOf(names.filter(Boolean)), ...alternativesIn(ing.name ?? '')],
    };
  });
  return (text) => findIn(text, candidates);
}

function findIn(step: string, candidates: { ing: RecipeIngredient; staple: boolean; variants: NameVariant[] }[]): RecipeIngredient[] {
  const folded = foldText(step).replace(/-/g, ' ');
  if (!folded) return [];
  const stepWords = folded.split(' ').filter(Boolean);
  const padded = ` ${folded} `;
  const singulars = stepWords.map(singularCandidates);

  // best (score, specificity) per step word index
  const best: { score: number; len: number; owners: Set<number> }[] = stepWords.map(() => ({ score: 0, len: 0, owners: new Set<number>() }));
  const hit = new Set<number>();
  candidates.forEach(({ variants, staple }, idx) => {
    for (const v of variants) {
      if (v.words.length > 1 && v.weight === 1) continue;
      if (v.words.length > 1) {
        const phrase = ` ${v.words.join(' ')}`;
        if (padded.includes(`${phrase} `) || padded.includes(`${phrase}n `) || padded.includes(`${phrase}en `) || padded.includes(`${phrase}e `)) {
          hit.add(idx);
          // the phrase owns its words: "pilze" in "Shiitake-Pilze" is not also Champignon
          claimPhrase(stepWords, v.words, best, idx);
        }
        continue;
      }
      const name = v.words[0]!;
      stepWords.forEach((w, wi) => {
        const s = wordScore(w, singulars[wi]!, name, v.singulars, staple || v.weight === 1) * (v.weight === 3 ? 1 : v.weight === 2 ? 0.9 : ALTERNATIVE_FACTOR);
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
  // "Kokos-Milch" out of "Kokos-Milch oder Sahne": wins over "Milch", not over a line of its own
  candidates.forEach(({ variants }, idx) => {
    for (const v of variants) {
      if (v.weight !== 1 || v.words.length < 2) continue;
      const own = stepWords.some((_, i) => v.words.every((w, k) => stepWords[i + k] === w && best[i + k]!.score >= PHRASE_OWNER_SCORE && !best[i + k]!.owners.has(idx)));
      if (!own) claimPhrase(stepWords, v.words, best, idx);
    }
  });
  for (const b of best) for (const o of b.owners) hit.add(o);
  return candidates.filter((_, i) => hit.has(i)).map((c) => c.ing);
}
