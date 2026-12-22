import type { RecipeIngredient } from '../../models/recipe';
import { sectionFillerWords, sectionPhraseStarts, sectionSpellings } from '../../../config/step-sections';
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

/** How strongly one step points to each section (F65, decision 279). */
export interface SectionScore {
  /** Ingredients the step names that only this section has. */
  ingredients: number;
  /** The above plus 2 when the step names what the section is about ("das Dressing"). */
  total: number;
}

/** The nouns of each heading with their singular forms, for {@link scoreSections}. */
export function sectionNouns(sections: readonly string[]): Map<string, string[][]> {
  return new Map(sections.map((s) => [s, headingNouns(s).map(singularCandidates)]));
}

/** `only` holds the section of each named ingredient that a single section has. */
export function scoreSections(step: string, nouns: Map<string, string[][]>, only: readonly string[]): Map<string, SectionScore> {
  const words = [...new Set(wordsOf(step))].filter((w) => w.length >= 3).map(singularCandidates);
  return new Map(
    [...nouns].map(([section, own]) => {
      const ingredients = only.filter((s) => s === section).length;
      const named = own.some((noun) => words.some((w) => sameNoun(w, noun)));
      return [section, { ingredients, total: ingredients + (named ? 2 : 0) }];
    }),
  );
}

/**
 * Which of `candidates` a step means: the one with the most points; without points or with equal points the section
 * of the step before. Several are left when that decides nothing, or when the step names own ingredients of both.
 */
export function pickSections(candidates: readonly string[], scores: Map<string, SectionScore>, previous: string | undefined): string[] {
  const total = (s: string) => scores.get(s)?.total ?? 0;
  const max = Math.max(...candidates.map(total));
  const top = candidates.filter((s) => total(s) === max);
  if (top.length < 2) return top;
  if (top.filter((s) => (scores.get(s)?.ingredients ?? 0) > 0).length >= 2) return top;
  return previous !== undefined && top.includes(previous) ? [previous] : top;
}

/** The section a whole step belongs to, for the step after it; undefined when unclear. */
export function sectionOfStep(sections: readonly string[], scores: Map<string, SectionScore>, previous: string | undefined): string | undefined {
  if (sections.every((s) => (scores.get(s)?.total ?? 0) === 0)) return previous;
  const top = pickSections(sections, scores, previous);
  if (top.length === 1) return top[0];
  return previous !== undefined && top.includes(previous) ? previous : undefined;
}
