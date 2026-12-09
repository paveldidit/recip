import { formatQuantity, scaleIngredient, type Recipe, type RecipeIngredient } from '@recip/shared';
import { fmt, plural, t } from '../i18n';

export interface ShareTextOptions {
  /** Target servings (defaults to the recipe's base servings). */
  servings?: number;
  /** Only the shopping part ("Kannst du das mitbringen?"). */
  ingredientsOnly?: boolean;
}

/** "250 g Mehl, gesiebt" – one ingredient line in the chosen servings. */
export function formatIngredientLine(ing: RecipeIngredient, factor: number): string {
  const scaled = scaleIngredient(ing, factor);
  const qty = formatQuantity(scaled);
  const name = scaled.name?.trim() || scaled.raw.trim();
  const note = scaled.note ? `, ${scaled.note}` : '';
  const opt = scaled.optional ? ` (${t.recipes.shareText.optional})` : '';
  return `${qty ? `${qty} ` : ''}${name}${note}${opt}`.trim();
}

/** Readable plain text of a recipe (pure, no browser APIs). */
export function formatRecipeShareText(recipe: Recipe, opts: ShareTextOptions = {}): string {
  const servings = opts.servings && opts.servings > 0 ? opts.servings : recipe.servings;
  const factor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const s = t.recipes.shareText;
  const lines: string[] = [];
  lines.push(recipe.title.trim());
  lines.push(plural(s.servings, servings));
  if (opts.ingredientsOnly) {
    lines.push('', s.bring);
  }
  lines.push('', s.ingredients);
  let currentGroup: string | undefined;
  for (const ing of recipe.ingredients) {
    if (ing.group !== currentGroup) {
      currentGroup = ing.group;
      if (currentGroup) lines.push('', `${currentGroup}:`);
    }
    lines.push(`- ${formatIngredientLine(ing, factor)}`);
  }
  if (!opts.ingredientsOnly) {
    if (recipe.steps.length) {
      lines.push('', s.steps);
      recipe.steps.forEach((step, i) => lines.push(`${i + 1}. ${step.trim()}`));
    }
    const source = [recipe.sourceName, recipe.sourceUrl].filter(Boolean).join(' – ');
    if (source) lines.push('', fmt(s.source, { source }));
  }
  return lines.join('\n');
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Web Share API with clipboard fallback. The caller shows the toast for 'copied'. */
export async function shareText(title: string, text: string): Promise<ShareResult> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    // fall through to clipboard
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
