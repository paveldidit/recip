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

/** The nouns of each heading with their singular forms, for {@link scoreSections}. */
export function sectionNouns(sections: readonly string[]): Map<string, string[][]> {
  return new Map(sections.map((s) => [s, headingNouns(s).map(singularCandidates)]));
}

/**
 * How strongly one step points to each section (F65, decision 279): 1 for each named ingredient that only this
 * section has (`only` holds the section of each), 2 when the step names what the section is about ("das Dressing").
 */
export function scoreSections(step: string, nouns: Map<string, string[][]>, only: readonly string[]): Map<string, number> {
  const words = [...new Set(wordsOf(step))].filter((w) => w.length >= 3).map(singularCandidates);
  return new Map(
    [...nouns].map(([section, own]) => {
      const named = own.some((noun) => words.some((w) => sameNoun(w, noun)));
      return [section, only.filter((s) => s === section).length + (named ? 2 : 0)];
    }),
  );
}

/**
 * The section a step is clearly about: alone in front, with a hint of its own. Otherwise undefined; the section of
 * the step before is no hint, because an amount of the wrong section is worse than two lines.
 */
export function clearSection(scores: Map<string, number>): string | undefined {
  const max = Math.max(...scores.values());
  const top = [...scores].filter(([, n]) => n === max);
  return max > 0 && top.length === 1 ? top[0]![0] : undefined;
}
