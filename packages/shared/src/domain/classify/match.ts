import { foldText } from '../ingredients/normalize';

/** Folded text for keyword matching: umlauts unified, hyphens/apostrophes become spaces. */
export function foldForMatch(text: string): string {
  return foldText(text).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Keyword match on already folded text (see {@link foldForMatch}).
 * Short keywords (≤ 3 chars) must be whole words, medium ones (4) match at a word start,
 * longer single-word keywords also match inside German compounds ("Spargelrisotto" ← "risotto").
 * Multi-word keywords match at a word start.
 */
export function hasKeyword(folded: string, keyword: string): boolean {
  const kw = foldForMatch(keyword);
  if (!kw || !folded) return false;
  const hay = ` ${folded} `;
  if (kw.length <= 3) return hay.includes(` ${kw} `);
  if (kw.length === 4 || kw.includes(' ')) return hay.includes(` ${kw}`);
  return hay.includes(kw);
}

/** Number of distinct keywords from the list found in the text. */
export function countKeywords(folded: string, keywords: readonly string[]): number {
  let n = 0;
  for (const k of keywords) if (hasKeyword(folded, k)) n++;
  return n;
}
