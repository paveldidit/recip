import type { Ingredient } from '../../models/ingredient';
import type { Language } from '../../models/base';
import type { RecipeIngredient } from '../../models/recipe';
import { NUMBER_PATTERN, RANGE_SEPARATOR_PATTERN, parseNumber } from '../ingredients/parser';
import { roundAmount } from '../ingredients/scale';
import { allUnitAliases, convertAmount, findUnit, getUnit } from '../ingredients/units';
import { stepIngredientFinder } from './step-ingredients';
import { stepWordEdits, type StepWordEdit, type StepWordSource } from './step-word-forms';
import { foldText } from '../ingredients/normalize';
import { measuredWaterFoods } from '../../../config/measured-water-foods';
import { rinsePhrases, utilityIngredients, utilityPhrases, type UtilityKind } from '../../../config/step-utility-phrases';
import { impliedIngredients, impliedJoiners, impliedNegation, type ImpliedKind } from '../../../config/implied-step-ingredients';
import { stepVagueAdverbs, stepVagueAmounts } from '../../../config/step-vague-amounts';
import { blankSideClauses } from './step-side-clauses';
import { hintedSections, pickSections, sectionNouns, sectionOf, sectionPhrases } from './step-sections';
import { stepAmountLeadWords, stepCounterArticles, stepCounterWords } from '../../../config/step-counter-words';

/** An amount as written in a step ("2 EL", "1–2 TL", "3" for "3 Eier"). `unit` is a unit id or undefined. */
export interface StepQuantity {
  amount: number;
  amountMax?: number;
  unit?: string;
}

/** One amount in a step text that belongs to an ingredient: "2 EL" in "2 EL Öl erhitzen". */
export interface StepAmountSpan extends StepQuantity {
  /** Index in the recipe's ingredient list. */
  ingredientIndex: number;
  /**
   * The lines of the same ingredient in other sections when it is unclear which one the step means (F65): the number
   * scales with the servings, but it is no part of a certain line.
   */
  alternatives?: number[];
  /** Position of the number(s) in the step text ("2" or "1–2"), without unit. */
  start: number;
  end: number;
}

/**
 * Where the amount shown for an ingredient in one step comes from:
 * - `list`: the whole amount of the ingredient list (the step names no amount, or it is unclear)
 * - `step`: the step names an amount next to the ingredient ("2 EL Öl")
 * - `half`: "die Hälfte der Butter" / "half of the butter"
 * - `rest`: "das restliche Öl": the list amount minus what earlier steps named
 * - `utility`: water or salt used as a tool ("in Salzwasser kochen"): show the name only, no amount (F20)
 * - `some`: "etwas Olivenöl": show the name only, no amount (F67)
 * - `implied`: salt, pepper, oil or water that the step names but the list lacks (F48): the name, with the amount
 *   only when the step names one ("2 EL Öl erhitzen")
 */
export type StepAmountSource = 'list' | 'step' | 'half' | 'rest' | 'utility' | 'some' | 'implied';

export interface StepIngredientAmount {
  /** For `implied`: a made-up line with the name only (not part of the recipe). */
  ingredient: RecipeIngredient;
  /** Index in the recipe's ingredient list; for `implied` past its end. */
  ingredientIndex: number;
  source: StepAmountSource;
  /**
   * What this step needs, in base servings. Undefined for `list` (use the ingredient itself), `utility` and `some` (no
   * amount) and `implied` without an amount in the step.
   */
  quantity?: StepQuantity;
  /** Which basic an `implied` item is. */
  implied?: ImpliedKind;
  /** The step names the amount, but not which of several sections it comes from (F65): no "von …". */
  unclear?: true;
  /** Heading of the ingredient's section, when the same ingredient of another section is shown too (F65). */
  section?: string;
}

export interface StepAmounts {
  items: StepIngredientAmount[];
  /** Amounts in the step text that belong to an ingredient or an implied basic (for scaling the text with the servings). */
  spans: StepAmountSpan[];
}

type Lookup = (id: string) => Ingredient | undefined;

/**
 * Finds the ingredients a piece of step text names: the list ingredients ({@link stepIngredientFinder}) plus the
 * basics salt, pepper, oil and water that the list lacks (F48, config `implied-step-ingredients.ts`). Those get
 * made-up lines after the list (`all`, indexes from `listCount` on).
 */
interface Matcher {
  all: RecipeIngredient[];
  /** What each list line counts as when looking for the same ingredient in other sections (F65). */
  keys: string[][];
  listCount: number;
  /** Written names, catalog names and synonyms of the list lines. */
  names: string[];
  implied: Map<number, ImpliedKind>;
  find(text: string): number[];
  /** Set when `find` leaves out lines of other sections (F65). */
  sectioned?: true;
}

/** The basics one list line stands for: one ("Olivenöl" → oil), two ("Salz und Pfeffer"), or none. */
function basicsOf(ing: RecipeIngredient): ImpliedKind[] {
  const name = (ing.name ?? ing.raw).toLowerCase();
  const kindOfPart = (part: string) => {
    const words = foldText(part).split(' ').filter(Boolean);
    return impliedIngredients.find((d) => words.some((w) => d.covers.nameWords.test(w)))?.kind;
  };
  const parts = name.split(impliedJoiners).filter((p) => p.trim());
  if (parts.length >= 2) {
    const kinds = parts.map(kindOfPart);
    if (kinds.every((k) => k) && new Set(kinds).size === kinds.length) return kinds as ImpliedKind[];
  }
  if (ing.ingredientId) {
    // a catalog id decides ("Paprika" is red-bell-pepper, never pepper)
    const kind = impliedIngredients.find((d) => d.covers.ids.includes(ing.ingredientId!))?.kind;
    return kind ? [kind] : [];
  }
  const kind = parts.length === 1 ? kindOfPart(parts[0]!) : undefined;
  return kind ? [kind] : [];
}

/** Stands for a masked section heading (F71): ends the search for the ingredient after "2 EL" or "die Hälfte der", but no clause. */
const GAP = '|';

/** Basics a text names as whole words, not after a negation ("ohne Salz"). */
function basicsNamed(text: string): Set<ImpliedKind> {
  const out = new Set<ImpliedKind>();
  for (const d of impliedIngredients) {
    for (const m of text.matchAll(d.words)) {
      const clause = text.slice(0, m.index).split(/[.,;:!?()]/).pop() ?? '';
      if (!impliedNegation.test(clause.replaceAll(GAP, ' '))) out.add(d.kind);
    }
  }
  return out;
}

function matcherFor(ingredients: RecipeIngredient[], lookup: Lookup, language?: Language): Matcher {
  const all = [...ingredients];
  const implied = new Map<number, ImpliedKind>();
  const covers = new Map<ImpliedKind, number[]>();
  const combined: { index: number; kinds: ImpliedKind[] }[] = [];
  ingredients.forEach((ing, index) => {
    const kinds = basicsOf(ing);
    if (kinds.length > 1) combined.push({ index, kinds });
    else if (kinds[0]) covers.set(kinds[0], [...(covers.get(kinds[0]) ?? []), index]);
  });
  const virtual = new Map<ImpliedKind, number>();
  for (const d of impliedIngredients) {
    if (covers.has(d.kind)) continue;
    const name = language === 'en' ? d.name.en : d.name.de;
    virtual.set(d.kind, all.length);
    implied.set(all.length, d.kind);
    all.push({ raw: name, name });
  }
  const listed = stepIngredientFinder(ingredients, lookup);
  const search = (text: string): number[] => {
    const hits = new Set(listed(text).map((ing) => ingredients.indexOf(ing)));
    const kinds = basicsNamed(text);
    // "Salz und Pfeffer" in one line: only when the text names both; otherwise each basic on its own (F48)
    for (const { index, kinds: both } of combined) {
      if (both.every((k) => kinds.has(k))) {
        hits.add(index);
        for (const k of both) kinds.delete(k);
      } else hits.delete(index);
    }
    for (const kind of kinds) {
      const own = covers.get(kind);
      if (!own) hits.add(virtual.get(kind)!);
      // "Öl erhitzen" with "Olivenöl" in the list: that one is meant, unless the text already names an oil of the list
      else if (!own.some((i) => hits.has(i))) for (const i of own) hits.add(i);
    }
    return [...hits].sort((a, b) => a - b);
  };
  // the same words come up again and again while a step is read
  const known = new Map<string, number[]>();
  const find = (text: string): number[] => {
    const hits = known.get(text) ?? search(text);
    known.set(text, hits);
    return hits;
  };
  const names = ingredients.flatMap((ing) => {
    const cat = ing.ingredientId ? lookup(ing.ingredientId) : undefined;
    return [ing.name ?? ing.raw, ...(cat ? [cat.name, ...cat.synonyms] : [])];
  });
  return { all, keys: ingredients.map(sameKeys), listCount: ingredients.length, names, implied, find };
}

/**
 * Lines with a common key are the same ingredient (F65): same catalog id, otherwise same name. All kinds of salt are
 * one, all kinds of pepper too; oils stay apart. "Salz und Pfeffer" in one line has both keys.
 */
function sameKeys(ing: RecipeIngredient): string[] {
  const kinds = basicsOf(ing);
  if (kinds.length > 0 && kinds.every((k) => k === 'salt' || k === 'pepper')) return kinds.map((k) => `kind:${k}`);
  return [identity(ing)];
}

const identity = (ing: RecipeIngredient | undefined) => ing?.ingredientId ?? `name:${foldText(ing?.name ?? ing?.raw ?? '')}`;

/** One step prepared for matching: its text without side clauses (F66) and the matcher for its section (F65). */
interface StepContext {
  text: string;
  /** `text` with the section headings (F71). */
  headed: string;
  matcher: Matcher;
  /** The step has hints for more than one section. */
  several?: true;
}

/**
 * Prepares the steps of one recipe. `earlier` are the steps before: an ingredient of a side clause goes only when one
 * of them names it, so that none is missing everywhere (F66). Without `earlier` all of them go, which is enough for
 * the amounts, because a clause with an amount always stays. Without an ingredient that several sections share, every
 * step uses the plain matcher. With `steps` (all of the recipe), a repeated section heading ("Für Pasta und Gemüse")
 * names no ingredient (F71), unless no step names it otherwise.
 */
function contextReader(base: Matcher, steps?: string[]): (step: string, earlier?: string[]) => StepContext {
  const keysOf = (text: string) => base.find(text).flatMap((i) => base.keys[i] ?? [`implied:${i}`]);
  const blank = (step: string, known?: Set<string>) =>
    blankSideClauses(step, (clause) => {
      if (spansIn(clause, base).length > 0) return clause;
      const all = ' '.repeat(clause.length);
      if (!known || keysOf(clause).every((k) => known.has(k))) return all;
      return clause.replace(/[\p{L}-]+/gu, (word) => {
        const keys = keysOf(word);
        return keys.length > 0 && keys.every((k) => known.has(k)) ? ' '.repeat(word.length) : word;
      });
    });
  const read = (step: string, hints: string, earlier?: string[]) => {
    const known = earlier && hints !== step ? new Set(earlier.flatMap((s) => keysOf(blank(s)))) : undefined;
    return known ? blank(step, known) : hints;
  };
  const list = base.all.slice(0, base.listCount);
  const sectionsByKey = new Map<string, Set<string>>();
  base.keys.forEach((keys, i) => {
    for (const k of keys) sectionsByKey.set(k, (sectionsByKey.get(k) ?? new Set()).add(sectionOf(list[i])));
  });
  const shared = [...sectionsByKey.values()].some((s) => s.size > 1);
  const sections = [...new Set(list.map(sectionOf))];
  const nouns = sectionNouns(sections);
  const headings = steps ? sectionPhrases(sections, base.names) : [];
  const gap = (length: number) => GAP.padEnd(length);
  const withoutHeadings = (step: string, mask?: (phrase: string) => string) =>
    headings.reduce(
      (text, re) =>
        [...text.matchAll(re)].reduce((out, m) => {
          const masked = out.slice(0, m.index) + (mask?.(m[0]) ?? gap(m[0].length)) + out.slice(m.index + m[0].length);
          return !mask || keepsSpans(spansIn(out, base), spansIn(masked, base)) ? masked : out;
        }, text),
      step,
    );
  // "pasta water" is no mention of the pasta, and neither is a side clause: it goes itself when an earlier step names the ingredient
  // several sections with the same ingredient: unclear whose line a step means, so the heading stays
  const elsewhere = new Set((headings.length > 0 ? steps!.flatMap((s) => keysOf(utilityUses(withoutHeadings(blank(s)), () => false).text)) : []).filter((k) => (sectionsByKey.get(k)?.size ?? 0) < 2));
  /** Names no ingredient besides its heading; salt, water and an oil without an amount do not count. */
  const alone = (step: string) => {
    const rest = utilityUses(withoutHeadings(step), () => false).text;
    return !base.find(rest).some((i) => i < base.listCount && basicsOf(list[i]!).length === 0) && !spansIn(withoutHeadings(step), base).some((s) => s.ingredientIndex < base.listCount);
  };
  /** Keeps the words no step names otherwise, and a phrase that an amount belongs to ("2 EL Nussmus-Creme"). */
  const unheaded = (step: string, earlier: string[] = []) => {
    if (headings.length === 0) return step;
    // "Für Nudeln und Soße Salzwasser aufkochen": without another ingredient the step is about the heading's, the first time
    const before = alone(step) ? new Set(earlier.flatMap((s) => keysOf(alone(s) ? s : withoutHeadings(s)))) : elsewhere;
    const known = (k: string) => elsewhere.has(k) && before.has(k);
    return withoutHeadings(step, (phrase) => {
      if (keysOf(phrase).every(known)) return gap(phrase.length);
      return phrase.replace(/[\p{L}-]+/gu, (word) => {
        const keys = keysOf(word);
        return keys.length > 0 && keys.every(known) ? gap(word.length) : word;
      });
    });
  };
  return (step, earlier) => {
    // a side clause gives no hint for the section, even when its ingredient stays
    const hints = blank(step);
    const headed = read(step, hints, earlier);
    const text = unheaded(headed, earlier);
    if (!shared) return { text, headed, matcher: base };
    const only = [...new Set(keysOf(hints))].map((k) => [...(sectionsByKey.get(k) ?? [])]).filter((s) => s.length === 1).map((s) => s[0]!);
    const hinted = hintedSections(hints, nouns, only);
    return { text, headed, matcher: inSection(base, (candidates) => pickSections(candidates, hinted)), ...(hinted.length > 1 ? { several: true as const } : {}) };
  };
}

/** No amount is lost or moves to another ingredient. */
const keepsSpans = (before: StepAmountSpan[], after: StepAmountSpan[]) =>
  before.every((s) => after.some((o) => o.start === s.start && o.ingredientIndex === s.ingredientIndex));

/** The matcher without the lines of other sections: "Olivenöl" in a step about the dressing is the dressing's (F65). */
function inSection(base: Matcher, pick: (sections: string[]) => string[]): Matcher {
  const group = (i: number) => sectionOf(base.all[i]);
  const find = (text: string): number[] => {
    const hits = base.find(text);
    const listed = hits.filter((i) => i < base.listCount);
    const generic = basicsNamed(text);
    const out = new Set(hits);
    // how many keys of a line speak for another section; "Salz und Pfeffer" goes only when both do
    const against = new Map<number, number>();
    for (const key of new Set(listed.flatMap((i) => base.keys[i] ?? []))) {
      const lines = listed.filter((i) => base.keys[i]!.includes(key) && !namedItself(i, listed, key, text));
      const kind = key === 'kind:salt' || key === 'kind:pepper' ? (key.slice(5) as ImpliedKind) : undefined;
      if (lines.length > 0 && kind && generic.has(kind)) {
        // "Salz" in a step about the topping, which lists "Grobes Meersalz": that one, not the dough's salt
        const all = base.keys.flatMap((k, i) => (k.length === 1 && k[0] === key ? [i] : []));
        const kept = pick([...new Set([...all, ...lines].map(group))]);
        const missing = kept.filter((g) => !lines.some((i) => group(i) === g));
        if (missing.length > 0) {
          for (const i of lines) if (base.keys[i]!.length === 1 && !kept.includes(group(i))) out.delete(i);
          for (const i of all) if (missing.includes(group(i))) out.add(i);
          continue;
        }
      }
      const candidates = [...new Set(lines.map(group))];
      if (candidates.length < 2) continue;
      const kept = pick(candidates);
      for (const i of lines) if (!kept.includes(group(i))) against.set(i, (against.get(i) ?? 0) + 1);
    }
    for (const [i, n] of against) if (n === base.keys[i]!.length) out.delete(i);
    return [...out].sort((a, b) => a - b);
  };
  /** "Meersalz" written out names that line even next to other salt; plain "Salz" names none in particular. */
  const namedItself = (line: number, hits: number[], key: string, text: string): boolean => {
    const others = hits.filter((i) => base.keys[i]!.includes(key) && identity(base.all[i]) !== identity(base.all[line]));
    if (others.length === 0) return false;
    return text.split(/[^\p{L}-]+/u).some((word) => {
      if (word.length < 3 || basicsNamed(word).size > 0) return false;
      const found = base.find(word);
      return found.includes(line) && !others.some((i) => found.includes(i));
    });
  };
  return { ...base, find, sectioned: true };
}

/** True for lines of the same ingredient in different sections: which one is meant is unclear, the ingredient is not. */
function sameInSections(found: number[], m: Matcher): boolean {
  if (found.length < 2 || found.some((i) => i >= m.listCount)) return false;
  return m.keys[found[0]!]!.some((k) => found.every((i) => m.keys[i]!.includes(k))) && new Set(found.map((i) => sectionOf(m.all[i]))).size > 1;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT_ALT = allUnitAliases().map(escapeRe).join('|');
const APPROX = String.raw`(?:(?:ca\.?|circa|etwa|ungefähr|about|approx\.?)\s+)?`;
/** "2", "1–2", "ca. 200 g", "1 ½ EL", "2EL". Groups: 1 = numbers, 2 = first, 3 = second, 4 = unit. */
const MEASURE = String.raw`${APPROX}((${NUMBER_PATTERN})(?:${RANGE_SEPARATOR_PATTERN}(${NUMBER_PATTERN}))?)(?:\s*(${UNIT_ALT})(?=[\s,;:!?)(/]|\.(?:\s|$)|$))?`;
/** A measure that is not part of a longer number, word, date or fraction. */
const MEASURE_RE = new RegExp(String.raw`(?<![\p{L}\d/.,])${MEASURE}`, 'giu');
/** "Öl (2 EL)": a measure alone in brackets. */
const BRACKET_RE = new RegExp(String.raw`\(\s*${MEASURE}\s*\)`, 'giu');
const HALF_RE = /(?<![\p{L}])(?:(?:die|the)\s+)?(?:(?:andere|zweite|erste|other|first|second)\s+)?(?:hälfte|haelfte)\s+(?:der|des|vom|von\s+der|von\s+dem|von\s+den|von)\s+|(?<![\p{L}])half\s+(?:of\s+)?(?:the\s+)?/giu;
const REST_RE =
  /(?<![\p{L}])(?:(?:restlich|übrig|uebrig)(?:e[nsmr]?)?|remaining)\s+|(?<![\p{L}])rest\s+(?:des|der|vom|von\s+der|von\s+dem|von\s+den|von|of\s+the|of)\s+/giu;

/** Words that end the search for the ingredient after an amount ("2 Minuten in Öl" never gives "2 Öl"). */
const STOP_WORDS = new Set([
  'und', 'oder', 'mit', 'in', 'im', 'ins', 'auf', 'an', 'bei', 'bis', 'für', 'zu', 'zum', 'zur', 'dann', 'danach', 'sowie', 'je', 'pro',
  'and', 'or', 'with', 'in', 'into', 'on', 'at', 'for', 'to', 'until', 'then', 'each', 'per',
]);
const MAX_WORDS = 3;
/** "2 EL von dem Öl", "2 tbsp of the oil": allowed between a unit and the ingredient, never after a bare number. */
const LINK_WORDS = new Set(['der', 'die', 'das', 'den', 'dem', 'des', 'von', 'vom', 'of', 'the']);
/** "Schritt 2", "Step 2": a number after such a word is never an amount. */
const COUNTER_BEFORE = /(?:schritt|schritte|step|steps|stufe|nr\.?|no\.?|punkt)\s*$/i;
/**
 * "Variante 1", "Backblech 2:", "Varianten 1 und 2" right before a number without unit (F58, config
 * `step-counter-words.ts`). Group 1 is the word before the counter word (an article makes it an object again).
 */
const COUNTER_WORD_BEFORE = new RegExp(
  String.raw`(?:^|[^\p{L}])(?:(\p{L}+)\s+)?\p{L}*(?:${stepCounterWords.map(escapeRe).join('|')})\s*[:\-–]?\s*(?:${NUMBER_PATTERN}\s*(?:,|und|and|&|\+|bis|to|oder|or|–|-)\s*)*$`,
  'iu',
);
const ARTICLES = new Set(stepCounterArticles);
const LEAD_WORDS = new Set(stepAmountLeadWords);
const isMeasured = (ing: RecipeIngredient | undefined) => {
  const kind = getUnit(ing?.unit)?.kind;
  return kind === 'mass' || kind === 'volume';
};

/** A number without unit that counts something ("Variante 1", "Teig 2") instead of being an amount (F58, decision 259). */
function isCounter(before: string): boolean {
  const m = COUNTER_WORD_BEFORE.exec(before);
  return !!m && !(m[1] && ARTICLES.has(m[1].toLowerCase()));
}

/**
 * The general rule of F58: a number without unit right after a capitalised word that is not the first of its
 * sentence ("Für Kuchen 2 Mehl …") is no amount for an ingredient the list measures in weight or volume. Not when the
 * word is an ingredient itself ("Von den Eiern 1 Ei"), follows an article ("in den Topf 2 Zwiebeln") or is a lead
 * word like "Schluss".
 */
function isLabelled(before: string, ing: RecipeIngredient | undefined, m: Matcher): boolean {
  if (!/\p{L}\.?\s+$/u.test(before) || !isMeasured(ing)) return false;
  const clause = wordsBefore(before);
  const sentence = (before.split(/[!?:;]|\.(?:\s|$)/).pop() ?? '').split(/\s+/).filter(Boolean);
  const word = clause[clause.length - 1];
  if (!word || sentence.length < 2 || !isCapitalised(word)) return false;
  const prev = clause[clause.length - 2]?.toLowerCase();
  const plain = word.toLowerCase().replace(/\.$/, '');
  if (STOP_WORDS.has(plain) || LEAD_WORDS.has(plain) || (prev && ARTICLES.has(prev))) return false;
  return m.find(word).length === 0;
}

const wordsAfter = (text: string): string[] => {
  const part = /^[^,;:!?()|]*/.exec(text)?.[0] ?? '';
  // a sentence end ("Öl. Dann"), not a dot in "Pck."
  return part.split(/\.(?:\s|$)/)[0]!.split(/\s+/).filter(Boolean);
};
const wordsBefore = (text: string): string[] => {
  const parts = text.split(/[,;:!?()|]|\.(?:\s|$)/);
  return (parts[parts.length - 1] ?? '').split(/\s+/).filter(Boolean);
};
const isCapitalised = (w: string) => /^\p{Lu}/u.test(w);

/**
 * The one ingredient named by the first words after an amount: lower-case words (adjectives, "of", "der") may
 * come first ("2 EL neutrales Öl"), but the first capitalised word that is no ingredient ends the search
 * ("2 Minuten", "200 Grad"). Several ingredients for the same words → none (unclear); only the same ingredient in
 * several sections gives all its lines (F65).
 */
function ingredientsAfter(all: string[], m: Matcher, linked = true): number[] {
  let start = 0;
  while (start < all.length && LINK_WORDS.has(all[start]!.toLowerCase())) start++;
  if (start > 0 && !linked) return [];
  const words = all.slice(start);
  for (let j = 0; j < Math.min(MAX_WORDS, words.length); j++) {
    const w = words[j]!;
    if (STOP_WORDS.has(w.toLowerCase())) return [];
    const found = m.find(words.slice(0, j + 1).join(' '));
    if (found.length === 1 || sameInSections(found, m)) return found;
    if (found.length > 1 || isCapitalised(w)) return [];
  }
  return [];
}

/** The ingredient named by the last words before "(2 EL)". */
function ingredientsBefore(words: string[], m: Matcher): number[] {
  for (let k = 1; k <= Math.min(MAX_WORDS, words.length); k++) {
    const part = words.slice(words.length - k);
    if (STOP_WORDS.has(part[0]!.toLowerCase())) return [];
    const found = m.find(part.join(' '));
    if (found.length === 1 || sameInSections(found, m)) return found;
    if (found.length > 1) return [];
  }
  return [];
}

function toSpan(m: RegExpExecArray, offset: number, [ingredientIndex, ...alternatives]: number[]): StepAmountSpan | undefined {
  const amount = parseNumber(m[2]!);
  if (ingredientIndex === undefined || amount === undefined || amount <= 0) return undefined;
  const span: StepAmountSpan = { amount, ingredientIndex, ...(alternatives.length ? { alternatives } : {}), start: 0, end: 0 };
  if (m[3]) {
    const max = parseNumber(m[3]);
    if (max === undefined || max <= amount) return undefined;
    span.amountMax = max;
  }
  if (m[4]) {
    const unit = findUnit(m[4]) ?? findUnit(m[4].replace(/\.$/, ''));
    if (!unit) return undefined;
    span.unit = unit.id;
  }
  span.start = m.index + offset + m[0].indexOf(m[1]!);
  span.end = span.start + m[1]!.length;
  return span;
}

/**
 * Amounts written next to an ingredient in one step text: "2 EL Öl", "2 große Zwiebeln", "Öl (2 EL)". Also for
 * salt, pepper, oil and water the list lacks (F48); their `ingredientIndex` is past the end of the list.
 */
export function findStepAmountSpans(step: string, ingredients: RecipeIngredient[], lookup: Lookup): StepAmountSpan[] {
  const { text, matcher } = contextReader(matcherFor(ingredients, lookup))(step);
  return spansIn(text, matcher);
}

/** {@link findStepAmountSpans} for all steps of a recipe at once. */
export function findAllStepAmountSpans(steps: string[], ingredients: RecipeIngredient[], lookup: Lookup): StepAmountSpan[][] {
  const read = contextReader(matcherFor(ingredients, lookup));
  return steps.map((step) => {
    const { text, matcher } = read(step);
    return spansIn(text, matcher);
  });
}

function spansIn(step: string, matcher: Matcher): StepAmountSpan[] {
  const out: StepAmountSpan[] = [];
  for (const m of step.matchAll(MEASURE_RE)) {
    // "2 Minuten" fails here: the ingredient has to follow the amount
    const before = step.slice(0, m.index);
    if (COUNTER_BEFORE.test(before)) continue;
    // "Für Variante 1 Kakaopulver sieben": the 1 counts variants (F58); "Variante 1: 25 g Kakaopulver" stays an amount
    if (!m[4] && isCounter(before)) continue;
    const found = ingredientsAfter(wordsAfter(step.slice(m.index + m[0].length)), matcher, !!m[4]);
    if (found.length === 0) continue;
    if (!m[4] && isLabelled(before, matcher.all[found[0]!], matcher)) continue;
    const span = toSpan(m, 0, found);
    if (span) out.push(span);
  }
  for (const m of step.matchAll(BRACKET_RE)) {
    const found = ingredientsBefore(wordsBefore(step.slice(0, m.index)), matcher);
    if (found.length === 0) continue;
    const inner = new RegExp(MEASURE, 'iu').exec(m[0].slice(1));
    if (!inner) continue;
    const span = toSpan(inner, m.index + 1, found);
    if (span && !out.some((s) => s.start === span.start)) out.push(span);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Ingredient indexes named right after a phrase like "die Hälfte der" or "das restliche". */
function ingredientsAfterPhrase(step: string, re: RegExp, matcher: Matcher): { clear: number[]; unclear: number[] } {
  const clear: number[] = [];
  const unclear: number[] = [];
  for (const m of step.matchAll(re)) {
    const found = ingredientsAfter(wordsAfter(step.slice(m.index + m[0].length)), matcher);
    (found.length === 1 ? clear : unclear).push(...found);
  }
  return { clear, unclear };
}

const VAGUE_RE = new RegExp(String.raw`(?<!\p{L})(?:${stepVagueAmounts.map((w) => w.replace(/ /g, String.raw`\s+`)).join('|')})\s+(?!(?:${stepVagueAdverbs.join('|')})(?!\p{L}))`, 'giu');

/** Ingredients named right after "etwas", "ein wenig", "some" (F67); not "die etwas abgekühlte Butter". */
function vagueIn(step: string, matcher: Matcher): number[] {
  return [...step.matchAll(VAGUE_RE)].flatMap((m) => {
    const before = wordsBefore(step.slice(0, m.index)).at(-1)?.toLowerCase();
    if (before && stepCounterArticles.includes(before)) return [];
    const words = wordsAfter(step.slice(m.index + m[0].length));
    // "etwas ruhen lassen die Butter …": an article later on starts something new
    const cut = words.findIndex((w, i) => i > 0 && ARTICLES.has(w.toLowerCase()) && !LINK_WORDS.has(words[i - 1]!.toLowerCase()));
    return ingredientsAfter(cut > 0 ? words.slice(0, cut) : words, matcher);
  });
}

/** Sum of amounts in the unit of the first one; undefined when the units do not fit together. */
function sumQuantities(qs: StepQuantity[]): StepQuantity | undefined {
  const first = qs[0];
  if (!first) return undefined;
  let amount = 0;
  let max = 0;
  let range = false;
  for (const q of qs) {
    const a = convertQuantity(q, first.unit);
    if (!a) return undefined;
    amount += a.amount;
    max += a.amountMax ?? a.amount;
    if (a.amountMax !== undefined) range = true;
  }
  const out: StepQuantity = { amount: tidy(amount) };
  if (range) out.amountMax = tidy(max);
  if (first.unit) out.unit = first.unit;
  return out;
}

const tidy = (n: number) => Number(n.toFixed(4));

function convertQuantity(q: StepQuantity, unit: string | undefined): StepQuantity | undefined {
  if (q.unit === unit) return q;
  if (!q.unit || !unit) return undefined;
  const amount = convertAmount(q.amount, q.unit, unit);
  if (amount === undefined) return undefined;
  const out: StepQuantity = { amount, unit };
  if (q.amountMax !== undefined) {
    const max = convertAmount(q.amountMax, q.unit, unit);
    if (max === undefined) return undefined;
    out.amountMax = max;
  }
  return out;
}

const listQuantity = (ing: RecipeIngredient): StepQuantity | undefined =>
  ing.amount === undefined
    ? undefined
    : { amount: ing.amount, ...(ing.amountMax !== undefined ? { amountMax: ing.amountMax } : {}), ...(ing.unit ? { unit: ing.unit } : {}) };

const sameQuantity = (a: StepQuantity, b: StepQuantity | undefined) =>
  !!b && a.unit === b.unit && tidy(a.amount) === tidy(b.amount) && a.amountMax === b.amountMax;

interface StepUses {
  spans: StepAmountSpan[];
  half: number[];
  rest: number[];
  vague: number[];
  /** "Die Hälfte"/"das restliche" of an ingredient of several sections, unclear which (F65): nothing is computed. */
  unclear: number[];
}

function usesOf({ text: step, matcher }: StepContext): StepUses {
  const half = ingredientsAfterPhrase(step, HALF_RE, matcher);
  const rest = ingredientsAfterPhrase(step, REST_RE, matcher);
  return {
    spans: spansIn(step, matcher),
    half: half.clear,
    rest: rest.clear,
    vague: vagueIn(step, matcher),
    unclear: [...half.unclear, ...rest.unclear],
  };
}

/** The step names an amount of this ingredient, but not for which section (F65). */
const unclearAmount = (uses: StepUses, index: number) => uses.spans.some((s) => s.alternatives && (s.ingredientIndex === index || s.alternatives.includes(index)));

/**
 * "2 EL Olivenöl" with olive oil in several sections and no hint which: the amount of the step, once, for all its
 * lines. Not when more than that may be meant: with "die Hälfte"/"das restliche", with units that do not add up, for
 * different kinds of salt, or when a step about several sections names the ingredient again without an amount.
 */
function unclearQuantities({ text, matcher, several }: StepContext, uses: StepUses): { lines: number[]; quantity: StepQuantity }[] {
  const out: { lines: number[]; quantity: StepQuantity }[] = [];
  for (const span of uses.spans) {
    if (!span.alternatives || out.some((o) => o.lines.includes(span.ingredientIndex))) continue;
    const lines = [span.ingredientIndex, ...span.alternatives];
    const own = uses.spans.filter((s) => lines.includes(s.ingredientIndex));
    const quantity = sumQuantities(own.map(quantityOf));
    if (!quantity || lines.some((i) => uses.unclear.includes(i) || identity(matcher.all[i]) !== identity(matcher.all[lines[0]!]))) continue;
    const mentions = text.split(/[^\p{L}-]+/u).filter((w) => w.length >= 2 && matcher.find(w).some((i) => lines.includes(i))).length;
    if (several && mentions > own.length) continue;
    out.push({ lines, quantity });
  }
  return out;
}

const quantityOf = ({ amount, amountMax, unit }: StepQuantity): StepQuantity => ({ amount, ...(amountMax !== undefined ? { amountMax } : {}), ...(unit ? { unit } : {}) });

/** The part of one ingredient a step uses, without looking at other steps (`rest` stays unresolved). */
function partOf(ing: RecipeIngredient, index: number, uses: StepUses): { source: StepAmountSource; quantity?: StepQuantity } {
  const own = uses.spans.filter((s) => s.ingredientIndex === index && !s.alternatives);
  const halves = uses.half.filter((i) => i === index).length;
  const rest = uses.rest.includes(index);
  const kinds = (own.length > 0 ? 1 : 0) + (halves > 0 ? 1 : 0) + (rest ? 1 : 0);
  // "etwas Olivenöl": a bit of it, how much is up to the cook (F67)
  if (kinds === 0 && uses.vague.includes(index) && !unclearAmount(uses, index) && !uses.unclear.includes(index)) return { source: 'some' };
  // mixed hints in one step ("2 EL Öl … das restliche Öl"): the step uses everything
  if (kinds !== 1) return { source: 'list' };
  if (rest) return { source: 'rest' };
  const total = listQuantity(ing);
  if (halves > 0) {
    if (!total || halves > 1 || total.amountMax !== undefined) return { source: 'list' };
    return { source: 'half', quantity: { ...total, amount: tidy(total.amount / 2) } };
  }
  const quantity = sumQuantities(own.map(quantityOf));
  if (!quantity || sameQuantity(quantity, total)) return { source: 'list' };
  return { source: 'step', quantity };
}

/**
 * What each ingredient of one step needs (decision 166): the amount the step text names next to it
 * ("2 EL Öl in einer Pfanne erhitzen" → 2 EL of 5 EL), half of it ("die Hälfte der Butter"), the rest
 * ("das restliche Öl" → list amount minus what earlier steps named) or, without such a hint, the whole list
 * amount as before. Amounts are in base servings; scale them like the list. `steps` should be the texts
 * as displayed (after the imperial conversion), so that `spans` point into the shown text.
 *
 * Salt, pepper, oil and water that the step names but the list lacks follow at the end as `implied` (F48,
 * decision 250), named in `language`.
 */
export function stepIngredientAmounts(
  steps: string[],
  stepIndex: number,
  ingredients: RecipeIngredient[],
  lookup: Lookup,
  language?: Language,
): StepAmounts {
  const read = contextReader(matcherFor(ingredients, lookup, language), steps);
  const context = read(steps[stepIndex] ?? '', steps.slice(0, stepIndex));
  const { text: step, matcher } = context;
  const uses = usesOf(context);
  // "200 ml heißes Nudelwasser" as a list line is that line, not water as a tool (F71)
  const lines = ingredients.filter((ing) => !utilityKindOf(ing, lookup)).map((ing) => ` ${foldText(ing.name ?? '')} `);
  const tools = utilityUses(step, (phrase) => lines.some((name) => name.includes(` ${foldText(phrase).replace(/wasser[ns]$/, 'wasser')} `)));
  const measured = measuredWaterFoods.some((re) => re.test(context.headed));
  const indexes = (text: string) => new Set(matcher.find(text));
  const named = indexes(step);
  // named outside the water phrases ("Mit Salz abschmecken" next to "in Salzwasser kochen")
  const plain = tools.text === step ? named : indexes(tools.text);
  for (const s of uses.spans) named.add(s.ingredientIndex);
  let earlier: StepUses[] | undefined;
  const open = unclearQuantities(context, uses);
  const items: StepIngredientAmount[] = [];
  matcher.all.forEach((ingredient, ingredientIndex) => {
    const amount = open.find((o) => o.lines.includes(ingredientIndex));
    if (amount) {
      if (amount.lines[0] === ingredientIndex) items.push({ ingredient, ingredientIndex, source: 'step', quantity: amount.quantity, unclear: true });
      return;
    }
    const explicit = uses.spans.some((s) => s.ingredientIndex === ingredientIndex) || uses.half.includes(ingredientIndex) || uses.rest.includes(ingredientIndex);
    // an amount in the step wins (decision 166); otherwise water and salt as a tool have no amount (F20)
    if (!explicit && !plain.has(ingredientIndex)) {
      const kind = utilityKindOf(ingredient, lookup);
      if (kind && tools.kinds.has(kind)) {
        // "Salzwasser" names no line itself: only the salt of this step's section (F65)
        if (matcher.sectioned && !matcher.find(kind === 'salt' ? 'Salz' : 'Wasser').includes(ingredientIndex)) return;
        // rice, couscous …: their water is measured, so it keeps the amount ("Reis in Salzwasser garen")
        if (kind === 'water' && measured) named.add(ingredientIndex);
        else {
          items.push({ ingredient, ingredientIndex, source: 'utility' });
          return;
        }
      }
      // rinsing water is no ingredient of the step
      if (kind === 'water' && tools.rinse) return;
    }
    if (!named.has(ingredientIndex)) return;
    const part = partOf(ingredient, ingredientIndex, uses);
    if (part.source === 'rest') {
      earlier ??= steps.slice(0, stepIndex).map((s, i) => usesOf(read(s, steps.slice(0, i))));
      const quantity = restOf(ingredient, ingredientIndex, earlier);
      items.push(quantity ? { ingredient, ingredientIndex, source: 'rest', quantity } : { ingredient, ingredientIndex, source: 'list' });
      return;
    }
    items.push({ ingredient, ingredientIndex, ...part });
  });
  // made-up lines: the name, or the amount the step names; never "von …" (F48)
  const out = labelSections(items, matcher).map((it) => {
    const kind = matcher.implied.get(it.ingredientIndex);
    if (!kind) return it;
    const { quantity, ...rest } = it;
    return { ...rest, source: 'implied' as const, implied: kind, ...(it.source === 'step' && quantity ? { quantity } : {}) };
  });
  return { items: out, spans: uses.spans };
}

/**
 * The same ingredient from several sections, when the step does not tell which one it means (F65): both lines with
 * their section, but without an amount only once.
 */
function labelSections(items: StepIngredientAmount[], matcher: Matcher): StepIngredientAmount[] {
  const hasAmount = (it: StepIngredientAmount) => !!it.quantity || (it.source === 'list' && it.ingredient.amount !== undefined);
  const twins = (it: StepIngredientAmount) =>
    items.filter((o) => o !== it && matcher.keys[it.ingredientIndex]?.some((k) => matcher.keys[o.ingredientIndex]?.includes(k)) && sectionOf(o.ingredient) !== sectionOf(it.ingredient));
  return items.flatMap((it, i) => {
    const others = twins(it);
    const same = others.filter((o) => !hasAmount(o) && identity(o.ingredient) === identity(it.ingredient));
    if (!hasAmount(it) && same.some((o) => items.indexOf(o) < i)) return [];
    // one line stands for all sections without an amount: no single heading fits
    const section = !hasAmount(it) && same.length > 0 ? '' : sectionOf(it.ingredient);
    return [others.length > 0 && section ? { ...it, section } : it];
  });
}

/** Water or salt by catalog id or name (config `utilityIngredients`). */
function utilityKindOf(ing: RecipeIngredient, lookup: Lookup): UtilityKind | undefined {
  const cat = ing.ingredientId ? lookup(ing.ingredientId) : undefined;
  const names = [ing.name, cat?.name].filter((n): n is string => !!n).map((n) => foldText(n).trim());
  for (const [kind, { ids, names: known }] of Object.entries(utilityIngredients) as [UtilityKind, { ids: string[]; names: string[] }][]) {
    if (ing.ingredientId && ids.includes(ing.ingredientId)) return kind;
    if (names.some((n) => known.some((k) => foldText(k) === n))) return kind;
  }
  return undefined;
}

/** Water/salt used as a tool and rinsing water in one step; `text` is the step without these phrases. `listed`: the phrase is a list line itself. */
function utilityUses(step: string, listed: (phrase: string) => boolean): { kinds: Set<UtilityKind>; rinse: boolean; text: string } {
  const kinds = new Set<UtilityKind>();
  let text = step;
  const blank = (m: RegExpMatchArray) => {
    const i = m.index ?? 0;
    text = text.slice(0, i) + ' '.repeat(m[0].length) + text.slice(i + m[0].length);
  };
  for (const { pattern, uses } of utilityPhrases) {
    for (const m of step.matchAll(pattern)) {
      if (/salz|salt/i.test(m[0])) kinds.add('salt');
      if (listed(m[0])) continue;
      for (const k of uses) kinds.add(k);
      blank(m);
    }
  }
  let rinse = false;
  for (const pattern of rinsePhrases) {
    for (const m of step.matchAll(pattern)) {
      rinse = true;
      blank(m);
    }
  }
  return { kinds, rinse, text };
}

/** List amount minus what earlier steps named; undefined when that is unclear or nothing is left. */
function restOf(ing: RecipeIngredient, index: number, earlier: StepUses[]): StepQuantity | undefined {
  const total = listQuantity(ing);
  if (!total || total.amountMax !== undefined) return undefined;
  const used: StepQuantity[] = [];
  for (const uses of earlier) {
    if (unclearAmount(uses, index) || uses.unclear.includes(index)) return undefined;
    const part = partOf(ing, index, uses);
    // "etwas Öl" took a bit nobody measured; like an ingredient named without an amount it does not count
    if (part.source === 'some') continue;
    if (part.source === 'list') {
      // an earlier step that named the ingredient without an amount: unknown how much it took
      if (uses.spans.some((s) => s.ingredientIndex === index) || uses.half.includes(index) || uses.rest.includes(index)) return undefined;
      continue;
    }
    if (part.source === 'rest' || !part.quantity) return undefined;
    used.push(part.quantity);
  }
  if (used.length === 0) return undefined;
  const converted = used.map((q) => convertQuantity(q, total.unit));
  if (converted.some((q) => !q)) return undefined;
  const usedSum = sumQuantities(converted as StepQuantity[]);
  if (!usedSum || usedSum.amountMax !== undefined) return undefined;
  const left = tidy(total.amount - usedSum.amount);
  if (left <= 0) return undefined;
  return { amount: left, ...(total.unit ? { unit: total.unit } : {}) };
}

/**
 * The step text with the ingredient amounts from {@link findStepAmountSpans} scaled by `factor`
 * ("2 EL Öl" → "4 EL Öl" for twice the servings). All other numbers (times, temperatures) stay as written. With
 * `words` the unit or ingredient after the number follows it ("1 Zwiebel" → "2 Zwiebeln", F70); without a sure form
 * it stays as written.
 */
export function scaleStepText(
  text: string,
  spans: StepAmountSpan[],
  factor: number,
  format: (value: number, unit?: string) => string,
  words?: StepWordSource,
): string {
  if (factor === 1 || spans.length === 0) return text;
  const edits: StepWordEdit[] = [];
  for (const s of spans) {
    const amount = roundAmount(s.amount * factor, s.unit);
    const max = s.amountMax !== undefined ? roundAmount(s.amountMax * factor, s.unit) : undefined;
    const a = format(amount, s.unit);
    edits.push({ start: s.start, end: s.end, text: max !== undefined ? `${a}–${format(max, s.unit)}` : a });
    if (words) edits.push(...stepWordEdits(text, s, { before: (s.amountMax ?? s.amount) > 1, after: (max ?? amount) > 1 }, words));
  }
  let out = text;
  for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}
