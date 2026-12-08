import type { RecipeExtractor, ImportedIngredientLine } from '@recip/shared';
import type { HTMLElement } from 'node-html-parser';
import { compact, finishRecipe, metaContent, parseHtml, textOf } from '../lib/html';
import { absoluteUrl, cleanText, parseYield } from '../lib/text';

const ING_HEADING = /^(zutaten|zutatenliste|ingredients?)\b[^a-zäöü]{0,3}$|^(zutaten|ingredients?)\s*(für|for)\b/i;
const STEP_HEADING = /^(zubereitung|zubereitungsschritte|anleitung|so geht'?s|instructions?|directions?|method|preparation|steps)\b[^a-zäöü]{0,3}$/i;
const SKIP_ANCESTORS = new Set(['NAV', 'FOOTER', 'HEADER', 'ASIDE']);
const MAX_ITEMS = 80;

const headingLevel = (el: HTMLElement) => (/^H([1-6])$/.exec(el.tagName)?.[1] ? Number(el.tagName[1]) : 0);

function inSkippedArea(el: HTMLElement): boolean {
  let p = el.parentNode as HTMLElement | null;
  while (p) {
    if (SKIP_ANCESTORS.has(p.tagName)) return true;
    p = p.parentNode as HTMLElement | null;
  }
  return false;
}

/** Plugin markup (WP Recipe Maker). Ingredient text keeps amount, unit, name and the metric/imperial conversion. */
function wprm(root: HTMLElement) {
  const groups = root.querySelectorAll('.wprm-recipe-ingredient-group');
  const ingredients: ImportedIngredientLine[] = [];
  const readItems = (scope: HTMLElement, group?: string) => {
    for (const li of scope.querySelectorAll('.wprm-recipe-ingredient')) {
      const text = textOf(li);
      if (text) ingredients.push(group ? { text, group } : { text });
    }
  };
  if (groups.length) {
    for (const g of groups) {
      const nameEl = g.querySelector('.wprm-recipe-group-name');
      readItems(g, nameEl ? textOf(nameEl) || undefined : undefined);
    }
  } else {
    readItems(root);
  }
  const steps = root
    .querySelectorAll('.wprm-recipe-instruction-text')
    .map((el) => textOf(el))
    .filter(Boolean);
  const servingsEl = root.querySelector('.wprm-recipe-servings');
  const unitEl = root.querySelector('.wprm-recipe-servings-unit');
  const servingsRaw = servingsEl ? textOf(servingsEl) : '';
  const name = root.querySelector('.wprm-recipe-name');
  return {
    ingredients,
    steps,
    title: name ? textOf(name) : undefined,
    servings: servingsRaw ? parseYield(unitEl ? `${servingsRaw} ${textOf(unitEl)}` : servingsRaw) : {},
  };
}

/** Tasty Recipes: ingredient headings (h4) group the following lists. */
function tasty(root: HTMLElement) {
  const ingredients: ImportedIngredientLine[] = [];
  const box = root.querySelector('.tasty-recipes-ingredients');
  if (box) {
    let group: string | undefined;
    for (const el of box.querySelectorAll('*')) {
      if (headingLevel(el) >= 3 || (el.tagName === 'P' && el.querySelector('strong') && !el.querySelector('li'))) {
        const t = textOf(el);
        if (t && !ING_HEADING.test(t)) group = t;
      } else if (el.tagName === 'LI' && !el.querySelector('li')) {
        const text = textOf(el);
        if (text) ingredients.push(group ? { text, group } : { text });
      }
    }
  }
  const steps = (root.querySelector('.tasty-recipes-instructions')?.querySelectorAll('li') ?? [])
    .map((li) => textOf(li))
    .filter(Boolean);
  const name = root.querySelector('.tasty-recipes-title');
  const yieldEl = root.querySelector('.tasty-recipes-yield');
  return { ingredients, steps, title: name ? textOf(name) : undefined, servings: yieldEl ? parseYield(textOf(yieldEl)) : {} };
}

/** Finds list items following a heading that matches `pattern` (until the next heading of the same or higher level). */
function afterHeading(root: HTMLElement, pattern: RegExp, withGroups: boolean, paragraphFallback: boolean): ImportedIngredientLine[] {
  const all = root.querySelectorAll('*');
  for (let i = 0; i < all.length; i++) {
    const h = all[i]!;
    const level = headingLevel(h);
    if (!level || inSkippedArea(h) || !pattern.test(textOf(h))) continue;
    const items: ImportedIngredientLine[] = [];
    const paragraphs: ImportedIngredientLine[] = [];
    let group: string | undefined;
    for (let j = i + 1; j < all.length && items.length < MAX_ITEMS; j++) {
      const el = all[j]!;
      const l = headingLevel(el);
      if (l && l <= level) break;
      if (l) {
        group = withGroups ? textOf(el) || undefined : undefined;
        continue;
      }
      if (el.tagName === 'LI' && !el.querySelector('li')) {
        const text = textOf(el);
        if (text) items.push(group ? { text, group } : { text });
      } else if (el.tagName === 'P' && paragraphFallback) {
        const text = textOf(el);
        if (text.length > 20) paragraphs.push({ text });
      }
    }
    if (items.length) return items;
    if (paragraphs.length) return paragraphs;
  }
  return [];
}

export const heuristicExtractor: RecipeExtractor = {
  id: 'heuristic',
  name: 'Heuristic (plugin markup + headings)',
  order: 120,
  matches: () => true,
  async extract(html, url) {
    const root = parseHtml(html);
    const w = wprm(root);
    const t = tasty(root);
    // Plugin markup wins when it produced ingredients, otherwise fall back to headings.
    const plugin = w.ingredients.length ? w : t.ingredients.length ? t : undefined;
    const ingredients = plugin?.ingredients ?? afterHeading(root, ING_HEADING, true, false);
    const steps = plugin?.steps.length
      ? plugin.steps
      : afterHeading(root, STEP_HEADING, false, true).map((s) => s.text);
    if (!ingredients.length) return null;

    const h1 = root.querySelector('h1');
    const title =
      plugin?.title || cleanText(metaContent(root, 'og:title')) || (h1 ? textOf(h1) : '') || cleanText(root.querySelector('title')?.rawText);
    return finishRecipe(
      compact({
        title: title || url.hostname,
        description: metaContent(root, 'og:description') ?? metaContent(root, 'description'),
        imageUrl: absoluteUrl(metaContent(root, 'og:image'), url),
        ...(plugin?.servings ?? {}),
        ingredients,
        steps,
        extractor: 'heuristic',
        warnings: ['heuristic-extraction'],
      }),
      root,
      url,
    );
  },
};
