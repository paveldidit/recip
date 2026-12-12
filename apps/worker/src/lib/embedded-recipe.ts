import type { ImportedIngredientLine, ImportedRecipe } from '@recip/shared';
// Deep import: pulling the whole shared index into the worker bundle would include large JSON.
import { embeddedJson } from '../../../../packages/shared/src/domain/page/structure';
import { stepImagesOf, type ExtractedStep } from '../extractors/jsonld';
import { compact, finishRecipe, parseHtml } from './html';
import { absoluteUrl, cleanText, parseDuration, parseYield } from './text';

/**
 * Recipes in embedded page data (__NEXT_DATA__, window.__STATE__ = {…}, <script type="application/json">,
 * Next.js flight data) instead of schema.org. Single-page apps often ship the data they render this way.
 *
 * The field names differ per site, so this looks for an object with a title, a list of ingredients and
 * a list of steps under the usual names, in any depth. Texts may be plain strings or localized objects
 * ({ de: "…", en: "…" }). Written against invented data (see apps/worker/KPTNCOOK.md): the real shape of a
 * page is checked first with the structure tool (Settings → Entwickler) and the names below are extended
 * when needed.
 */

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const TITLE_KEYS = ['title', 'localizedTitle', 'name', 'recipeName', 'recipeTitle', 'headline'];
const INGREDIENT_KEYS = ['ingredients', 'recipeIngredient', 'recipeIngredients', 'ingredientList', 'ingredientGroups', 'ingredientSections'];
const STEP_KEYS = ['steps', 'recipeSteps', 'preparationSteps', 'instructions', 'recipeInstructions', 'directions', 'preparation'];
const IMAGE_KEYS = ['imageList', 'images', 'image', 'coverImage', 'heroImage', 'mainImage', 'photo', 'thumbnail'];
const SERVING_KEYS = ['servings', 'portions', 'recipeYield', 'yield', 'serves', 'numberOfServings'];
const LANGS = ['de', 'deDE', 'de-DE', 'de_DE', 'ger', 'en', 'enEN', 'en-GB', 'en-US', 'en_GB', 'en_US'];

/** A text in a plain or localized form. German first, then English, then any. */
export function textIn(value: unknown, depth = 0): string {
  if (depth > 3 || value == null) return '';
  if (typeof value === 'string') return cleanText(value);
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    // [{ lang: "de", text: "…" }, …]
    const pick =
      value.find((v) => isObj(v) && /^de/i.test(String(v['lang'] ?? v['locale'] ?? v['language'] ?? ''))) ??
      value.find((v) => isObj(v) && /^en/i.test(String(v['lang'] ?? v['locale'] ?? v['language'] ?? ''))) ??
      (value.length === 1 ? value[0] : undefined);
    return pick === undefined ? '' : textIn(pick, depth + 1);
  }
  if (isObj(value)) {
    for (const k of LANGS) if (k in value) {
      const t = textIn(value[k], depth + 1);
      if (t) return t;
    }
    for (const k of ['text', 'value', 'title', 'name', 'label', 'content', 'description']) if (k in value) {
      const t = textIn(value[k], depth + 1);
      if (t) return t;
    }
  }
  return '';
}

const first = (o: Json, keys: string[]): unknown => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
};

const FRACTIONS: [number, string][] = [
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
  [1 / 3, '⅓'],
  [2 / 3, '⅔'],
];

function formatQuantity(q: unknown): string {
  if (typeof q === 'string') return cleanText(q);
  if (typeof q !== 'number' || !Number.isFinite(q) || q <= 0) return '';
  const whole = Math.floor(q);
  const frac = q - whole;
  const glyph = FRACTIONS.find(([v]) => Math.abs(v - frac) < 0.01)?.[1];
  if (frac < 0.01) return String(whole);
  if (glyph) return whole ? `${whole} ${glyph}` : glyph;
  return String(Math.round(q * 100) / 100).replace('.', ',');
}

/** One ingredient: a string, or an object with quantity / unit / name in common spellings. */
function ingredientText(item: unknown): string {
  if (typeof item === 'string') return cleanText(item);
  if (!isObj(item)) return '';
  if (typeof item['text'] === 'string' && !first(item, ['quantity', 'amount', 'name', 'ingredient'])) return cleanText(item['text']);
  const nested = isObj(item['ingredient']) ? item['ingredient'] : isObj(item['product']) ? item['product'] : undefined;
  const name = textIn(first(item, ['name', 'title', 'ingredientName', 'localizedTitle']) ?? (nested ? first(nested, ['title', 'name', 'localizedTitle', 'uncountableTitle']) : item['ingredient']));
  if (!name) return '';
  const qty = formatQuantity(first(item, ['quantity', 'amount', 'qty', 'quantityFrom', 'amountFrom']));
  const qtyTo = formatQuantity(first(item, ['quantityTo', 'amountTo', 'maxQuantity', 'maxAmount']));
  const unit = textIn(first(item, ['unit', 'measure', 'unitName', 'measureUnit', 'metricMeasure']));
  const note = textIn(first(item, ['note', 'comment', 'preparation', 'additionalInfo']));
  const amount = qty && qtyTo && qtyTo !== qty ? `${qty}–${qtyTo}` : qty;
  return [amount, unit, name].filter(Boolean).join(' ') + (note ? `, ${note}` : '');
}

/** Ingredient lists, also in groups ({ title, ingredients: […] }). */
function ingredientsFrom(value: unknown, group?: string, depth = 0): ImportedIngredientLine[] {
  if (depth > 3 || !Array.isArray(value)) return [];
  const out: ImportedIngredientLine[] = [];
  for (const item of value) {
    const inner = isObj(item) ? first(item, ['ingredients', 'items', 'list', 'entries']) : undefined;
    if (Array.isArray(inner)) {
      out.push(...ingredientsFrom(inner, textIn(first(item as Json, ['title', 'name', 'groupName', 'label'])) || group, depth + 1));
      continue;
    }
    const text = ingredientText(item);
    if (text) out.push({ text, ...(group ? { group } : {}) });
  }
  return out;
}

const STEP_IMAGE_KEYS = ['image', 'images', 'imageList', 'photo', 'media'];

/**
 * Step lists: strings or objects with a text (HowToSection-like nesting is flattened). A step object
 * may carry its photo (`image: { url }`, a URL or a list); it is passed on in the import contract of
 * step photos (`ImportedRecipe.stepImages`, DECISIONS Nr. 141), only as an absolute http(s) URL.
 */
function stepsFrom(value: unknown, base: URL, depth = 0): ExtractedStep[] {
  if (depth > 3) return [];
  if (typeof value === 'string') return cleanText(value) ? [{ text: cleanText(value) }] : [];
  if (!Array.isArray(value)) return [];
  const out: ExtractedStep[] = [];
  for (const item of value) {
    if (isObj(item)) {
      const inner = first(item, ['steps', 'itemListElement', 'items']);
      if (Array.isArray(inner)) {
        out.push(...stepsFrom(inner, base, depth + 1));
        continue;
      }
    }
    const text = typeof item === 'string' ? cleanText(item) : isObj(item) ? textIn(first(item, ['text', 'title', 'localizedTitle', 'description', 'content', 'instruction', 'body'])) : '';
    if (!text) continue;
    const image = isObj(item) ? imageFrom(first(item, STEP_IMAGE_KEYS), base) : undefined;
    out.push(image && /^https?:/i.test(image) ? { text, image } : { text });
  }
  return out;
}

/** First absolute image URL; in lists an entry marked as cover wins. */
function imageFrom(value: unknown, base: URL, depth = 0): string | undefined {
  if (depth > 3 || value == null) return undefined;
  if (typeof value === 'string') return /^(https?:)?\/\//i.test(value) ? absoluteUrl(value, base) : undefined;
  if (Array.isArray(value)) {
    const cover = value.find((v) => isObj(v) && /cover|main|hero/i.test(String(v['type'] ?? v['role'] ?? '')));
    for (const v of cover ? [cover, ...value] : value) {
      const r = imageFrom(v, base, depth + 1);
      if (r) return r;
    }
    return undefined;
  }
  if (isObj(value)) return imageFrom(first(value, ['url', 'src', 'href', 'contentUrl', 'original', 'large']), base, depth + 1);
  return undefined;
}

interface Candidate {
  node: Json;
  ingredients: ImportedIngredientLine[];
  steps: ExtractedStep[];
  title: string;
}

function findCandidates(value: unknown, base: URL, out: Candidate[], depth = 0): void {
  if (depth > 14 || value == null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const v of value.slice(0, 500)) findCandidates(v, base, out, depth + 1);
    return;
  }
  const node = value as Json;
  const ingredients = ingredientsFrom(first(node, INGREDIENT_KEYS));
  if (ingredients.length) {
    const title = textIn(first(node, TITLE_KEYS));
    const steps = stepsFrom(first(node, STEP_KEYS), base);
    if (title) out.push({ node, ingredients, steps, title });
  }
  for (const v of Object.values(node)) findCandidates(v, base, out, depth + 1);
}

/** The most complete recipe in the embedded data of a page, or null. */
export function recipeFromEmbeddedData(html: string, url: URL, extractor: string): ImportedRecipe | null {
  const candidates: Candidate[] = [];
  for (const block of embeddedJson(html)) findCandidates(block.value, url, candidates);
  if (!candidates.length) return null;
  const score = (c: Candidate) => c.ingredients.length * 2 + c.steps.length;
  const best = candidates.reduce((a, b) => (score(b) > score(a) ? b : a));
  const n = best.node;
  const durations = (keys: string[]) => parseDuration(first(n, keys));
  return finishRecipe(
    compact({
      title: best.title,
      description: textIn(first(n, ['description', 'teaser', 'summary', 'authorComment'])) || undefined,
      imageUrl: imageFrom(first(n, IMAGE_KEYS), url),
      ...parseYield(first(n, SERVING_KEYS)),
      prepTimeMin: durations(['prepTime', 'preparationTime']),
      cookTimeMin: durations(['cookTime', 'cookingTime']),
      totalTimeMin: durations(['totalTime']),
      ingredients: best.ingredients,
      steps: best.steps.map((st) => st.text),
      stepImages: stepImagesOf(best.steps),
      extractor,
    }),
    parseHtml(html),
    url,
  );
}
