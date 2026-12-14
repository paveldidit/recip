import { isStepTransition, type ImportedRecipe, type RecipeExtractor } from '@recip/shared';
import { recipeFromEmbeddedData } from '../lib/embedded-recipe';
import { ImportError } from '../lib/errors';
import { extractFromJsonLd } from './jsonld';
import { microdataExtractor } from './microdata';

const complete = (r: ImportedRecipe | null | undefined): r is ImportedRecipe => !!r && r.ingredients.length > 0 && r.steps.length > 0;

/**
 * Shared pages show only the first steps, the rest is in the app (checked by the users, DECISIONS Nr. 136).
 * The import keeps what the page has and says so, the app marks the recipe for completion.
 */
export const PARTIAL_STEPS = 'partial-steps';
const partial = (r: ImportedRecipe): ImportedRecipe => ({ ...r, warnings: [...new Set([...(r.warnings ?? []), PARTIAL_STEPS])] });

/**
 * The address of the loaded recipe page without query and hash. Every share creates a new short link,
 * and the redirect adds per-share parameters; the app compares the recipe id in this address to find
 * an existing import (`sourceKey`, DECISIONS Nr. 196).
 */
export function canonicalKptnCookUrl(url: URL): string {
  const u = new URL(url.toString());
  u.search = '';
  u.hash = '';
  return u.toString().replace(/\/$/, '');
}
const canonical = (r: ImportedRecipe, url: URL): ImportedRecipe => ({ ...r, sourceUrl: canonicalKptnCookUrl(url) });

/**
 * KptnCook pages start the steps with "Alles parat?" (often with a photo of all ingredients). A step whose
 * whole text is such a transition is dropped together with its photo; the photos of the other steps move
 * up with their step (decision 213). "Alles parat? Dann den Ofen vorheizen." stays.
 */
export function withoutTransitionSteps(r: ImportedRecipe): ImportedRecipe {
  const newIndex = new Map<number, number>();
  const steps: string[] = [];
  r.steps.forEach((text, i) => {
    if (isStepTransition(text)) return;
    newIndex.set(i, steps.length);
    steps.push(text);
  });
  if (steps.length === r.steps.length) return r;
  const { stepImages: oldImages, ...rest } = r;
  const stepImages = (oldImages ?? []).flatMap((img) => {
    const step = newIndex.get(img.step);
    return step === undefined ? [] : [{ ...img, step }];
  });
  return { ...rest, steps, ...(stepImages.length ? { stepImages } : {}) };
}
const cleaned = (r: ImportedRecipe | null | undefined) => (r ? withoutTransitionSteps(r) : r);

/**
 * KptnCook: only the page a share link publicly delivers is read, once, when a person imports it
 * (no login, no app API, no crawling). Order of attempts:
 * 1. schema.org data (JSON-LD, Microdata),
 * 2. data embedded for the web page itself (__NEXT_DATA__, window.__STATE__, JSON scripts).
 * A result counts only with ingredients AND steps. Otherwise (the full recipe is only in the app)
 * the import is reported as `unsupported-source` with `redirect: 'screenshot'`, and the app offers
 * the screenshot import. See apps/worker/KPTNCOOK.md and docs/DECISIONS.md Nr. 131–133.
 */
export const kptncookExtractor: RecipeExtractor = {
  id: 'kptncook',
  name: 'KptnCook share page',
  order: 10,
  matches: (url) => /(^|\.)kptncook\.com$/i.test(url.hostname),
  async extract(html, url) {
    const schema = cleaned(extractFromJsonLd(html, url, 'kptncook') ?? (await microdataExtractor.extract(html, url)));
    if (complete(schema)) return canonical(partial({ ...schema, extractor: 'kptncook' }), url);
    const embedded = cleaned(recipeFromEmbeddedData(html, url, 'kptncook'));
    if (complete(embedded)) return canonical(partial(embedded), url);
    throw new ImportError('unsupported-source', 'KptnCook share pages do not contain the full recipe. Use the screenshot import.', 'screenshot');
  },
};
