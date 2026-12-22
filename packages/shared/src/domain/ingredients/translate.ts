import namesEnDe from '../../../data/ingredient-names.en-de.json';
import type { Ingredient, RecipeIngredient } from '../../models';
import type { IngredientCatalog } from './catalog';
import { foldText, normalizeIngredientName, singularCandidates } from './normalize';

/** Self-written table for English variety names the catalog only knows under a generic entry. */
const TABLE = new Map(Object.entries(namesEnDe as Record<string, string>).map(([en, de]) => [foldText(en), de]));

/**
 * Entries with this many synonyms group several products (all pasta shapes, rice varieties,
 * sausages …). A specific variety must not become the generic German word ("jasmine rice" ≠ "Reis").
 */
const UMBRELLA_SYNONYMS = 12;

/** English words that do not make an ingredient more specific (beyond the matcher's stop words). */
const GENERIC_WORDS = new Set([
  'heavy', 'double', 'single', 'light', 'whole', 'plain', 'natural', 'white', 'fine', 'coarse', 'extra',
  'liquid', 'runny', 'granulated', 'all', 'purpose', 'all-purpose', 'ap', 'regular', 'stock', 'fillet', 'fillets',
  'cube', 'cheese', 'seeds', 'seed', 'canned', 'tinned',
]);

/** German words that stay lower-case inside a name. */
const LOWER = new Set(['mit', 'in', 'aus', 'und', 'der', 'die', 'das', 'im', 'zum', 'zur']);

function headWords(ing: Ingredient): Set<string> {
  const words = new Set<string>();
  for (const w of ing.id.split('-')) singularCandidates(w).forEach((c) => words.add(c));
  return words;
}

const isHead = (w: string, heads: Set<string>) => singularCandidates(w).some((c) => heads.has(c));

/** "puy-linsen" → "Puy-Linsen", "arborio reis" → "Arborio Reis". */
function capitalizeGerman(s: string): string {
  return s
    .split(' ')
    .map((w, i) => (i > 0 && LOWER.has(w) ? w : w.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('-')))
    .join(' ');
}

/** "Kirschtomate" → "Kirschtomaten" when the catalog knows that plural form. */
export function germanPlural(ing: Ingredient): string | undefined {
  const base = foldText(ing.name);
  for (const s of ing.synonyms) {
    const f = foldText(s);
    const suffix = f.slice(base.length);
    if (f.startsWith(base) && /^(n|en|e|s|er)$/.test(suffix)) return ing.name + suffix;
  }
  return undefined;
}

/**
 * "jasmine rice" → the German synonym of the same entry that starts like the variety word
 * and contains the German head word: "jasminreis" → "Jasminreis", "dijon mustard" → "Dijonsenf".
 */
function germanVariety(name: string, entry: Ingredient): string | undefined {
  const heads = headWords(entry);
  const mods = normalizeIngredientName(name)
    .split(' ')
    .filter((w) => w && !GENERIC_WORDS.has(w) && !isHead(w, heads));
  if (mods.length !== 1) return undefined;
  const prefix = mods[0]!.slice(0, 4);
  if (prefix.length < 3) return undefined;
  const germanHead = foldText(entry.name).split(/[\s-]/).pop()!.replace(/(en|n|e)$/, '');
  if (germanHead.length < 3) return undefined;
  const candidates = entry.synonyms.filter((s) => {
    const f = foldText(s);
    return f.startsWith(prefix) && f.includes(germanHead) && f !== foldText(name);
  });
  // prefer a compound word ("dijonsenf") over "dijon-senf" and "dijon senf"
  const best = candidates.find((s) => !/[\s-]/.test(s)) ?? candidates.find((s) => !s.includes(' ')) ?? candidates[0];
  return best ? capitalizeGerman(best) : undefined;
}

/** English plural ("tomatoes", "lemons", "cloves") – not "glass", "hummus", "asparagus". */
const looksPlural = (name: string) => /[a-z][^su]s$/i.test(name.trim());

/**
 * German display name for an ingredient of an English recipe, or `undefined` when it should
 * stay as written: unknown ingredient, unsure match, or a variety without a known German name.
 */
export function germanIngredientName(ing: RecipeIngredient, catalog: IngredientCatalog): string | undefined {
  const name = ing.name?.trim();
  if (!name) return undefined;
  const core = normalizeIngredientName(name);
  const fromTable =
    TABLE.get(foldText(name)) ?? TABLE.get(core) ?? TABLE.get(core.split(' ').filter((w) => !GENERIC_WORDS.has(w)).join(' '));
  if (fromTable) return fromTable;
  if (!ing.ingredientId) return undefined;

  const m = catalog.match(name);
  if (!m || m.ingredient.id !== ing.ingredientId || m.score < 0.95) return undefined;
  const entry = m.ingredient;
  const plural = germanPlural(entry);
  const folded = foldText(name);
  if (folded === foldText(entry.name) || (plural && folded === foldText(plural))) return undefined; // already German

  if (entry.synonyms.length >= UMBRELLA_SYNONYMS) {
    const heads = headWords(entry);
    const words = normalizeIngredientName(name).split(' ').filter((w) => w && !GENERIC_WORDS.has(w));
    if (!words.every((w) => isHead(w, heads))) return germanVariety(name, entry);
  }
  return (looksPlural(name) && plural) || entry.name;
}
