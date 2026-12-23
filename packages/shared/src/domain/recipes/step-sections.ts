import type { RecipeIngredient } from '../../models/recipe';
import { sectionDishWords, sectionFillerWords, sectionPhraseStarts, sectionSpellings } from '../../../config/step-sections';
import { foldText, singularCandidates } from '../ingredients/normalize';

/** The section of a list line as compared: its heading, or '' for lines above the first heading. */
export const sectionOf = (ing: RecipeIngredient | undefined): string => ing?.group?.trim() ?? '';

const FILLER = new Set(sectionFillerWords);
const PHRASE_STARTS = new Set(sectionPhraseStarts);
const spelled = (word: string) => sectionSpellings.reduce((w, [re, to]) => w.replace(re, to), word);
const wordsOf = (text: string) => foldText(text).replace(/-/g, ' ').split(' ').filter(Boolean).map(spelled);

/** What a heading is about: "Für das Salatdressing" → ["salatdressing"], "Teig und Belag" → ["teig", "belag"]. */
function headingNouns(heading: string): string[] {
  return heading
    .replace(/\([^)]*\)/g, ' ')
    .split(/\s+(?:und|and)\s+|[&+,/]/i)
    .map((part) => {
      const words = wordsOf(part);
      const cut = words.findIndex((w, i) => i > 0 && PHRASE_STARTS.has(w));
      return (cut > 0 ? words.slice(0, cut) : words).filter((w) => !FILLER.has(w)).at(-1);
    })
    .filter((w): w is string => !!w && w.length >= 3);
}

/** "Dressing" names "Salatdressing" and "Hefeteig" names "Teig"; "Käsesauce" does not name "Tomatensauce". */
function sameNoun(word: string[], noun: string[]): boolean {
  return word.some((w) => noun.some((n) => w === n || (w.length >= 4 && n.endsWith(w)) || (n.length >= 4 && w.endsWith(n))));
}

/** The nouns of each heading with their singular forms, for {@link hintedSections}. */
export function sectionNouns(sections: readonly string[]): Map<string, string[][]> {
  return new Map(sections.map((s) => [s, headingNouns(s).map(singularCandidates)]));
}

/**
 * The sections one step points to (F65, decision 279): it names an ingredient that only this section has (`only` holds
 * the section of each), or what the section is about ("das Dressing"). The step before is no hint, because an amount
 * of the wrong section is worse than two lines.
 */
export function hintedSections(step: string, nouns: Map<string, string[][]>, only: readonly string[]): string[] {
  const words = [...new Set(wordsOf(step))].filter((w) => w.length >= 3).map(singularCandidates);
  return [...nouns].filter(([section, own]) => only.includes(section) || own.some((noun) => words.some((w) => sameNoun(w, noun)))).map(([section]) => section);
}

/**
 * Which of `candidates` a step means: the one section all hints point to. With hints for several of them these are
 * left, otherwise all.
 */
export function pickSections(candidates: readonly string[], hinted: readonly string[]): string[] {
  const own = candidates.filter((s) => hinted.includes(s));
  return own.length > 0 && (hinted.length === 1 || own.length > 1) ? own : [...candidates];
}

const LEADING_FOR = /^(?:für|fuer|for)\s+(?:(?:den|die|das|the)\s+)?/iu;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "Pasta und Gemüse", not "roten, weichen Linsen" or "Linsen und zum Servieren": German nouns are capitalised. */
function severalThings(core: string): boolean {
  const words = core.replace(/\([^)]*\)/g, ' ').split(/\s+/);
  const cut = words.findIndex((w, i) => i > 0 && PHRASE_STARTS.has(foldText(w)));
  const about = (cut > 0 ? words.slice(0, cut) : words).join(' ');
  // commas in lower case join adjectives ("crispy, spicy tofu")
  const parts = about.split(/\p{Lu}/u.test(about) ? /\s+(?:und|and)\s+|[&+,/]/i : /\s+and\s+|[&+/]/i).map((p) => p.trim()).filter((p) => p && !/^(?:zum|zur|to|for)\s/i.test(p));
  const nouns = parts.filter((p) => /^\p{Lu}/u.test(p.split(/\s+/).at(-1)!));
  return (nouns.length > 0 ? nouns : parts).length > 1;
}

/**
 * Where a step only repeats a section heading (F71, decision 289): "Für Pasta und Gemüse" says which part the step
 * belongs to, it does not ask for pasta. The finished dish of a one-word heading ("Nussmus-Creme") counts without
 * "für" too, unless the list has it as an ingredient. Any other heading about one thing stays: "Für die roten
 * Linsen Brühe aufkochen" is about the lentils. Longest first: "Nudeln und Soße" before "Soße". `names` are the ingredient names.
 */
export function sectionPhrases(sections: readonly string[], names: readonly string[]): RegExp[] {
  const listed = names.map((n) => ` ${wordsOf(n).join(' ')} `);
  return [...sections].sort((a, b) => b.length - a.length).flatMap((section) => {
    const core = section.replace(/:\s*$/, '').replace(LEADING_FOR, '').trim();
    if (!core) return [];
    const words = core.split(/\s+/);
    const pattern = words.map(escapeRe).join(String.raw`\s+`);
    const last = wordsOf(core).at(-1) ?? '';
    const dish = words.length === 1 && sectionDishWords.some((w) => last.endsWith(w)) && !listed.some((n) => n.includes(` ${wordsOf(core).join(' ')} `));
    if (!dish && !severalThings(core)) return [];
    const lead = String.raw`(?:für|fuer|for)\s+(?:(?:den|die|das|the)\s+)?`;
    return [new RegExp(String.raw`(?<![\p{L}-])${dish ? `(?:${lead})?` : lead}${pattern}(?![\p{L}-])`, 'giu')];
  });
}
