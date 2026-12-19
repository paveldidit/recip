import { buildIngredient, isGroupHeader as sharedGroupHeader, normalizeTags, splitCombinedLine, type ImportedRecipe, type IngredientCatalog, type RecipeIngredient } from '@recip/shared';

/**
 * "Für den Teig:" – a short line ending with a colon and no leading amount, or a
 * heading without colon like "Für den Belag" (U17).
 */
export function isGroupHeader(line: string): boolean {
  const l = line.trim();
  return (l.length > 1 && l.length <= 60 && l.endsWith(':') && !/^\d/.test(l)) || !!sharedGroupHeader(l);
}

/** Name of a group header line: "Für den Teig:" → "Für den Teig". */
export const groupName = (l: string) => l.replace(/:\s*$/, '').trim();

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
      group = groupName(l);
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
  return normalizeTags(text.split(/[,;\n]/));
}

export const isValidUrl = (s: string): boolean => {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

/** Textarea contents for an ImportedRecipe (e.g. after "Mit KI aufräumen"). */
export function importedToText(r: Pick<ImportedRecipe, 'ingredients' | 'steps'>): { ingredientsText: string; stepsText: string } {
  const lines: string[] = [];
  let group: string | undefined;
  for (const ing of r.ingredients) {
    if (ing.group !== group) {
      group = ing.group;
      if (group) lines.push(`${group.replace(/:\s*$/, '')}:`);
    }
    lines.push(ing.text);
  }
  return { ingredientsText: lines.join('\n'), stepsText: r.steps.join('\n\n') };
}

/** The ingredient textarea as ImportedRecipe lines (group headers become `group`). */
export function textToImportedLines(text: string): ImportedRecipe['ingredients'] {
  const out: ImportedRecipe['ingredients'] = [];
  let group: string | undefined;
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    if (isGroupHeader(l)) group = groupName(l);
    else out.push({ text: l, ...(group ? { group } : {}) });
  }
  return out;
}

const HOUR = /^(h|std|stunde|stunden|hour|hours|hr|hrs)$/;
const MINUTE = /^(m|min|mins|minute|minuten|minutes)$/;

/**
 * Time field: "45", "45 Min.", "1 Stunde", "1,5 h", "1 Std. 20 Min." → minutes (U23).
 * Empty → undefined, not understood → null.
 */
export function parseMinutesText(s: string): number | null | undefined {
  const text = s.trim().toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  if (!text) return undefined;
  const tokens = text
    .replace(/(\d)([a-zäöü])/g, '$1 $2')
    .replace(/([a-zäöü])(\d)/g, '$1 $2')
    .split(/[\s.]+(?![0-9])|\s+/)
    .map((x) => x.replace(/\.$/, ''))
    .filter((x) => x && !/^(ca|etwa|circa|und|and)$/.test(x));
  let total = 0;
  let pending: number | undefined;
  for (const tok of tokens) {
    const n = tok === '½' ? 0.5 : tok === 'eine' || tok === 'ein' ? 1 : Number(tok);
    if (Number.isFinite(n) && n >= 0) {
      if (pending !== undefined) total += pending; // two numbers in a row: minutes
      pending = n;
    } else if (HOUR.test(tok) && pending !== undefined) {
      total += pending * 60;
      pending = undefined;
    } else if (MINUTE.test(tok) && pending !== undefined) {
      total += pending;
      pending = undefined;
    } else return null;
  }
  if (pending !== undefined) total += pending;
  return Math.round(total);
}

/** Servings field: "4", "12 Stück", "4 Portionen", "4–6" → the (first) number; not a number → null. */
export function parseServingsText(s: string): number | null | undefined {
  const text = s.trim();
  if (!text) return undefined;
  const m = /^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+)?\s*(?:stück|stk\.?|portionen|portion|personen|person|pers\.?|servings?|stücke)?$/i.exec(text);
  return m ? Number(m[1]!.replace(',', '.')) : null;
}
