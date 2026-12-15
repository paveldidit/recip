import { CHAT_EXTRACTOR, groupIngredientLines, recipeFromChatText, type ImportedRecipe } from '@recip/shared';
import { assembleRecipe, classifyLines } from './classify-lines';

/**
 * Reads a pasted AI-chat answer on the device (decision 223): the schema.org JSON the prompt asks for,
 * otherwise the plain text is sorted into title, ingredients and steps like screenshot text.
 */
export type ChatReading =
  /** The answer held recipe JSON. */
  | { kind: 'json'; recipe: ImportedRecipe }
  /** No JSON: the text was sorted line by line and needs a check ("Text prüfen"). */
  | { kind: 'text'; recipe: ImportedRecipe }
  /** Neither JSON nor recognisable ingredients or steps. */
  | { kind: 'none' };

/** Markdown of chat answers that the line sorting does not know: headings, bold, fences, quotes, tables. */
function plainLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((l) => !/^\s*(`{3,}|~{3,})/.test(l) && !/^\s*\|?\s*:?-{3,}/.test(l))
    .map((l) =>
      l
        .replace(/^\s*>\s?/, '')
        .replace(/^\s*#{1,6}\s+/, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/__(.+?)__/g, '$1')
        .replace(/^\s*\|(.*)\|\s*$/, (_m, inner: string) => inner.split('|').map((c) => c.trim()).filter(Boolean).join(' '))
        .trim(),
    )
    .filter(Boolean);
}

/** Text without JSON → recipe via the screenshot line sorting, or undefined when nothing fits. */
export function recipeFromChatLines(text: string): ImportedRecipe | undefined {
  const lines = plainLines(text);
  if (!lines.length) return undefined;
  const classified = classifyLines(lines);
  const assembled = assembleRecipe(classified.lines);
  const ingredients = groupIngredientLines(assembled.ingredients.map((t) => ({ text: t })));
  if (!ingredients.length && !assembled.steps.length) return undefined;
  return {
    title: assembled.title,
    ingredients,
    steps: assembled.steps,
    extractor: CHAT_EXTRACTOR,
    ...(classified.servings ? { servings: classified.servings } : {}),
  };
}

export function readChatAnswer(text: string): ChatReading {
  const json = recipeFromChatText(text);
  if (json) return { kind: 'json', recipe: json };
  const lines = recipeFromChatLines(text);
  return lines ? { kind: 'text', recipe: lines } : { kind: 'none' };
}
