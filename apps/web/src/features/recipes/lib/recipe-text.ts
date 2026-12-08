import { buildIngredient, splitCombinedLine, type IngredientCatalog, type RecipeIngredient } from '@recip/shared';

/** "Für den Teig:" – a short line ending with a colon and no leading amount. */
export function isGroupHeader(line: string): boolean {
  const l = line.trim();
  return l.length > 1 && l.length <= 60 && l.endsWith(':') && !/^\d/.test(l);
}

/**
 * Parses the ingredient textarea: one ingredient per line, group headers
 * ("Für den Teig:") apply to the lines below them.
 */
export function parseIngredientText(text: string, catalog: IngredientCatalog, language?: 'de' | 'en'): RecipeIngredient[] {
  const out: RecipeIngredient[] = [];
  let group: string | undefined;
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    if (isGroupHeader(l)) {
      group = l.slice(0, -1).trim();
      continue;
    }
    for (const part of splitCombinedLine(l, catalog)) {
      out.push(buildIngredient(part, catalog, { ...(group ? { group } : {}), ...(language ? { language } : {}) }));
    }
  }
  return out;
}

/** Inverse of parseIngredientText – used to fill the textarea when editing. */
export function ingredientsToText(ings: RecipeIngredient[]): string {
  const lines: string[] = [];
  let group: string | undefined;
  for (const ing of ings) {
    if (ing.group !== group) {
      group = ing.group;
      if (group) lines.push(`${group}:`);
    }
    lines.push(ing.raw);
  }
  return lines.join('\n');
}

/** Steps: one per line, or blocks separated by blank lines (then line breaks inside a block are kept as spaces). */
export function parseSteps(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\n\s*\n/);
  if (blocks.length > 1) return blocks.map((b) => b.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  return normalized
    .split('\n')
    .map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s+/, '').trim())
    .filter(Boolean);
}

export function parseTags(text: string): string[] {
  return [...new Set(text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean))];
}

export const isValidUrl = (s: string): boolean => {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};
