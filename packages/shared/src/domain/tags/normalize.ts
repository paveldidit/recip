import { tagAliases } from '../../../config/tags';
import { foldText } from '../ingredients/normalize';

/** Comparison key: case, umlauts, spaces, hyphens and "&"/"und"/"and" spelling ignored. */
export function tagKey(tag: string): string {
  return foldText(tag)
    .replace(/&/g, ' and ')
    .replace(/\bund\b/g, 'and')
    .replace(/[^a-z0-9]+/g, '');
}

let table: Map<string, string> | undefined;
function aliasTable(): Map<string, string> {
  if (!table) {
    table = new Map();
    for (const { label, aliases } of tagAliases) {
      table.set(tagKey(label), label);
      for (const a of aliases) table.set(tagKey(a), label);
    }
  }
  return table;
}

/** "nut-free" → "Ohne Nüsse"; unknown tags are only trimmed. */
export function normalizeTag(tag: string): string {
  const trimmed = tag.trim().replace(/\s+/g, ' ');
  return aliasTable().get(tagKey(trimmed)) ?? trimmed;
}

/** Normalizes and removes duplicates ("Nut free", "ohne Nüsse" → one tag), keeping the first order. */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = normalizeTag(raw);
    const key = tagKey(tag);
    if (!tag || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}
