import type { ImportedIngredientLine } from '../../models/imported-recipe';
import { isGroupHeader } from './parser';

/** Bullets in front of an ingredient line ("- 200 g Mehl", "• 2 Äpfel"). */
const BULLET = /^\s*[-–•*·]\s+/;

/**
 * Ingredient entries ending with a colon ("Für den Teig:") become the group of the lines below
 * them (as in the editor). Generic headings ("Zutaten:") are dropped. Used by every import
 * (`draftFromImported`, decision 226), lines that already carry a group keep it.
 */
export function groupIngredientLines(lines: readonly ImportedIngredientLine[]): ImportedIngredientLine[] {
  const out: ImportedIngredientLine[] = [];
  let group: string | undefined;
  for (const line of lines) {
    const text = line.text.replace(BULLET, '').replace(/^\*\*(.*)\*\*$/, '$1').trim();
    if (!text) continue;
    const header = isGroupHeader(text);
    if (header) {
      group = header;
      continue;
    }
    if (/:\s*$/.test(text) && !/^\d/.test(text) && text.length <= 60) continue;
    out.push({ ...line, text, ...(group && !line.group ? { group } : {}) });
  }
  return out;
}
