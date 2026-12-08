import type { RecipeExtractor, ImportedRecipe } from '@recip/shared';
import type { HTMLElement } from 'node-html-parser';
import { compact, finishRecipe, parseHtml, textOf } from '../lib/html';
import { absoluteUrl, cleanText, parseDuration, parseYield, toList } from '../lib/text';

/** Elements with the given itemprop that belong to `scope` (not to a nested itemscope). */
function props(scope: HTMLElement, name: string): HTMLElement[] {
  return scope.querySelectorAll(`[itemprop~="${name}"]`).filter((el) => {
    let p = el.parentNode as HTMLElement | null;
    while (p && p !== scope) {
      if (p.hasAttribute?.('itemscope')) return false;
      p = p.parentNode as HTMLElement | null;
    }
    return true;
  });
}

function valueOf(el: HTMLElement): string {
  const tag = el.tagName;
  if (tag === 'META') return el.getAttribute('content') ?? '';
  if (tag === 'TIME') return el.getAttribute('datetime') ?? textOf(el);
  if (tag === 'IMG' || tag === 'SOURCE') return el.getAttribute('src') ?? '';
  if (tag === 'A' || tag === 'LINK') return el.getAttribute('href') ?? '';
  return textOf(el);
}

function stepsOf(scope: HTMLElement): string[] {
  const out: string[] = [];
  for (const el of props(scope, 'recipeInstructions')) {
    const items = el.querySelectorAll('li');
    const paras = items.length ? items : el.querySelectorAll('p');
    if (paras.length) paras.forEach((p) => out.push(textOf(p)));
    else {
      const sub = el.querySelectorAll('[itemprop="text"]');
      if (sub.length) sub.forEach((s) => out.push(textOf(s)));
      else out.push(...el.innerHTML.split(/<br\s*\/?>|\n/i).map((l) => cleanText(l)));
    }
  }
  return out.filter(Boolean);
}

export const microdataExtractor: RecipeExtractor = {
  id: 'microdata',
  name: 'schema.org Microdata',
  order: 110,
  matches: () => true,
  async extract(html, url): Promise<ImportedRecipe | null> {
    const root = parseHtml(html);
    const scope = root.querySelector('[itemtype*="schema.org/Recipe"]');
    if (!scope) return null;
    const first = (name: string) => {
      const el = props(scope, name)[0];
      return el ? valueOf(el) : undefined;
    };
    const all = (...names: string[]) => names.flatMap((n) => props(scope, n).map(valueOf)).map(cleanText).filter(Boolean);

    const ingredients = all('recipeIngredient', 'ingredients').map((text) => ({ text }));
    const title = cleanText(first('name'));
    if (!title && !ingredients.length) return null;
    const prep = parseDuration(first('prepTime'));
    const cook = parseDuration(first('cookTime'));
    const yieldProp = props(scope, 'recipeYield').map(valueOf);

    return finishRecipe(
      compact({
        title: title || url.hostname,
        description: cleanText(first('description')) || undefined,
        imageUrl: absoluteUrl(first('image'), url),
        ...parseYield(yieldProp),
        prepTimeMin: prep,
        cookTimeMin: cook,
        totalTimeMin: parseDuration(first('totalTime')) ?? (prep && cook ? prep + cook : undefined),
        ingredients,
        steps: stepsOf(scope),
        cuisineHints: toList(all('recipeCuisine')),
        categoryHints: toList(all('recipeCategory')),
        keywords: toList(all('keywords').flatMap((k) => k.split(','))),
        extractor: 'microdata',
      }),
      root,
      url,
    );
  },
};
