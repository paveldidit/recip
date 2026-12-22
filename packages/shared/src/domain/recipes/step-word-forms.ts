import type { Language } from '../../models/base';
import type { Ingredient } from '../../models/ingredient';
import type { RecipeIngredient } from '../../models/recipe';
import { STOP_WORDS } from '../ingredients/normalize';
import { findUnit, getUnit } from '../ingredients/units';
import {
  accusativePrepositions,
  dativePrepositions,
  listPrepositions,
  notGermanSingular,
  sameAfterNumber,
  unclearPrepositions,
  wordsBeforeNumber,
  wordsWithoutEnding,
} from '../../../config/number-word-forms';

/**
 * Singular and plural after a scaled number in a step (F70, decision 283): "1 Zwiebel" → "2 Zwiebeln", "2 Dosen
 * Tomaten" → "1 Dose Tomaten". Both forms have to be in the ingredient catalog or the unit config; without a sure
 * form the words stay as written.
 */

/** Where the known word forms come from. */
export interface StepWordSource {
  ingredients: RecipeIngredient[];
  lookup: (id: string) => Ingredient | undefined;
  language?: Language | undefined;
}

/** A word in the step text to replace; positions refer to the original text. */
export interface StepWordEdit {
  start: number;
  end: number;
  text: string;
}

interface FormPair {
  one: string;
  many: string;
}

const lower = (s: string) => s.normalize('NFC').toLowerCase();

/** Last vowel with its umlaut: "apfel" → "äpfel", "granatapfel" → "granatäpfel", "nuss" → "nüss". */
function umlaut(word: string): string | undefined {
  const m = /^(.*)(au|[aou])([^aouäöü]*)$/.exec(word);
  if (!m) return undefined;
  const changed = { a: 'ä', o: 'ö', u: 'ü', au: 'äu' }[m[2]!]!;
  return m[1]! + changed + m[3]!;
}

/** Whether `many` is a regular German or English plural of `one`; both are known words of the same entry. */
function isPluralOf(many: string, one: string, language: Language | undefined, unit: boolean): boolean {
  if (many === one) return false;
  if (language === 'en') {
    return many === `${one}s` || many === `${one}es` || (/[^aeiou]y$/.test(one) && many === `${one.slice(0, -1)}ies`) || (/fe?$/.test(one) && many === one.replace(/fe?$/, 'ves'));
  }
  if (notGermanSingular.includes(one)) return false;
  // "orangen", not the English "oranges"
  if (one.endsWith('e')) return many === `${one}n`;
  // no German unit has a plural with s ("liters" is English)
  const endings = unit ? ['n', 'en', 'e', 'er'] : ['n', 'en', 'e', 'er', 's'];
  if (endings.some((e) => many === one + e) || (one.endsWith('s') && many === `${one}se`)) return true;
  const changed = umlaut(one);
  return !!changed && ['', 'e', 'er'].some((e) => many === changed + e);
}

/** "rote zwiebel" / "rote zwiebeln" → also "zwiebel" / "zwiebeln". */
function pairsOf(names: string[], language: Language | undefined, unit = false): FormPair[] {
  const forms = [...new Set(names.map(lower))];
  const out: FormPair[] = [];
  const add = (one: string, many: string) => {
    if (!out.some((p) => p.one === one && p.many === many)) out.push({ one, many });
  };
  for (const one of forms) {
    const many = forms.find((f) => isPluralOf(f, one, language, unit));
    if (!many) continue;
    add(one, many);
    const cut = one.lastIndexOf(' ') + 1;
    if (cut > 0 && many.startsWith(one.slice(0, cut))) add(one.slice(cut), many.slice(cut));
  }
  return out;
}

/** The new form with the letters of the written word where they agree: "Granatapfel" + "granatäpfel" → "Granatäpfel". */
function inCaseOf(written: string, form: string): string {
  const low = lower(written);
  let same = 0;
  while (same < low.length && same < form.length && low[same] === form[same]) same++;
  const rest = form.slice(same);
  const upper = /\p{Lu}/u.test(written[same] ?? '');
  return written.slice(0, same) + (upper ? rest.charAt(0).toUpperCase() + rest.slice(1) : rest);
}

type Case = 'plain' | 'dative' | 'unclear';
type Gender = 'feminine' | 'neuter' | undefined;

interface Noun {
  /** Singular as it would be written here. */
  one: string;
  many: string;
  manyDative: string;
  /** Only where the plural ending tells it: -n is feminine ("Zwiebeln", "Tomaten"), -er neuter ("Eier"). */
  gender: Gender;
  written: 'one' | 'many' | 'dative' | 'both';
}

const dativePlural = (many: string) => (/[ns]$/.test(many) ? many : `${many}n`);
const genderOf = ({ one, many }: FormPair): Gender => (many === `${one}er` ? 'neuter' : many === `${one}n` ? 'feminine' : undefined);

/** Shortest catalog word that counts as the last part of a compound ("Salatgurke"); shorter ones are too vague ("Ei"). */
const MIN_TAIL = 5;

function germanNoun(written: string, pairs: FormPair[]): Noun | undefined {
  const word = lower(written);
  const same = sameAfterNumber.find((s) => word === s || (word.endsWith(s) && word.length > s.length));
  if (same) return { one: written, many: written, manyDative: written, gender: undefined, written: 'both' };
  // the word itself first, then as the last part of a compound, the longest known word first
  const cuts = [0, ...Array.from({ length: Math.max(0, word.length - MIN_TAIL - 1) }, (_, i) => i + 2)];
  for (const cut of cuts) {
    const tail = word.slice(cut);
    if (cut > 0 && tail.length < MIN_TAIL) break;
    for (const pair of pairs) {
      const dative = dativePlural(pair.many);
      const form = tail === pair.one ? 'one' : tail === pair.many ? 'many' : tail === dative ? 'dative' : undefined;
      if (!form || (cut > 0 && pair.one.length < MIN_TAIL)) continue;
      const as = (f: string) => written.slice(0, cut) + inCaseOf(written.slice(cut), f);
      return { one: as(pair.one), many: as(pair.many), manyDative: as(dative), gender: genderOf(pair), written: form };
    }
  }
  return undefined;
}

const DATIVE = new Set(dativePrepositions);
const LIST = new Set(listPrepositions);
const UNCLEAR = new Set(unclearPrepositions);
const ACCUSATIVE = new Set(accusativePrepositions);
const PREPOSITIONS = new Set([...DATIVE, ...UNCLEAR, ...ACCUSATIVE]);
const BEFORE_NUMBER = new Set(wordsBeforeNumber);
const JOINERS = new Set(['und', 'oder', 'sowie', ',']);
const isNoun = (w: string) => /^\p{Lu}/u.test(w);
const isNumber = (w: string) => /^[\d¼½¾⅓⅔⅛]/.test(w);

/** The words of the sentence before a number, commas as words of their own, units without their dot ("Pck."). */
function sentenceBefore(before: string): string[] {
  const plain = before.replace(/\p{L}+\.(?=\s)/gu, (w) => (findUnit(w) || BEFORE_NUMBER.has(lower(w)) ? w.slice(0, -1) : w));
  const sentence = plain.split(/[!?:;()]|\.(?:\s|$)/).pop() ?? '';
  return sentence.replace(/,(?!\d)/g, ' , ').replace(/nach\s+und\s+nach/giu, ' ').split(/\s+/).filter(Boolean);
}

/**
 * The case the number and its noun stand in: dative right after "mit" and in a list after it ("mit Mehl und 1 Ei
 * verkneten"), `plain` (nominative or accusative) where no preposition reaches the number, otherwise `unclear`.
 */
function caseBefore(before: string): Case {
  const words = sentenceBefore(before);
  const low = words.map(lower);
  let end = low.length;
  while (end > 0 && BEFORE_NUMBER.has(low[end - 1]!)) end--;
  if (low.slice(end).includes('dem')) return 'dative';
  const at = low.slice(0, end).findLastIndex((w) => PREPOSITIONS.has(w));
  if (at < 0) return 'plain';
  const prep = low[at]!;
  if (ACCUSATIVE.has(prep)) return 'plain';
  const reach: Case = DATIVE.has(prep) ? 'dative' : 'unclear';
  const between = words.slice(at + 1, end);
  if (between.length === 0) return reach;
  // "rühre das Mehl an, 1 Ei …": part of the verb
  if (JOINERS.has(lower(between[0]!))) return 'plain';
  // "Mit dem Schneebesen 1 Ei": the number starts something new; "mit weiteren 2 Eiern" does not
  if (!JOINERS.has(lower(between[between.length - 1]!))) return between.some(isNoun) ? 'plain' : 'unclear';
  // a list ("mit Mehl und 1 Ei") as long as every part is one noun
  let part: string[] = [];
  let sure = true;
  for (const w of between) {
    if (!JOINERS.has(lower(w))) {
      part.push(w);
      continue;
    }
    if (part.length === 0) continue;
    let rest = part;
    part = [];
    if (isNumber(rest[0]!)) {
      rest = rest.slice(1);
      if (rest.length > 1 && isNumber(rest[0]!)) rest = rest.slice(1);
      if (rest.length > 1 && findUnit(rest[0]!)) rest = rest.slice(1);
    }
    const last = rest[rest.length - 1];
    if (!last) sure = false;
    else if (!isNoun(last)) {
      // "mit Zucker verrühren und 1 Ei": a verb closes the list; "mit Crème fraîche und 1 Ei" stays open
      if (/(n|t)$/.test(last)) return 'plain';
      sure = false;
    } else if (rest.filter(isNoun).length > 1) {
      // "In einer Schüssel Mehl und 1 Ei": two nouns in a row, the second starts the list of objects
      if (rest.length >= 2 && isNoun(rest[rest.length - 2]!)) return 'plain';
      sure = false;
    }
  }
  return sure && LIST.has(prep) ? 'dative' : 'unclear';
}

const ARTICLE = /^(?:der|die|das|den|dem|des|diese[nrsm]?|alle[nr]?|(?:mein|dein|unser|euer|eur|ihr|sein)e?[nrsm]?|\p{Ll}+en)$/u;

/** "die 2 großen Zwiebeln", "die restlichen 2 …": adjectives have other endings after an article. */
function articleBefore(before: string): boolean {
  const words = sentenceBefore(before).map(lower);
  while (words.length > 0 && BEFORE_NUMBER.has(words[words.length - 1]!) && !ARTICLE.test(words[words.length - 1]!)) words.pop();
  return ARTICLE.test(words[words.length - 1] ?? '');
}

/** Endings of adjectives, by the part before them; other words ("sehr", "fein", "rosa") have no ending. */
const ADJECTIVE = /^(\p{Ll}{2,}?)(e[nrsm]?)$/u;

/** New forms of the words between number and noun ("großes" → "große"), undefined when one of them is unsure. */
function germanAdjectives(words: string[], noun: Noun, toMany: boolean, before: string, context: Case): { words: string[]; dative: boolean } | undefined {
  const parts = words.map((w) => ADJECTIVE.exec(w));
  const endings = new Set(parts.flatMap((p) => (p ? [p[2]!] : [])));
  if (endings.size === 0) {
    // without an ending the case matters only when the plural shows it
    if (toMany && context === 'unclear' && noun.many !== noun.manyDative) return undefined;
    return { words, dative: context === 'dative' };
  }
  if (endings.size > 1) return undefined;
  const ending = [...endings][0]!;
  const article = articleBefore(before);
  const dative = context === 'dative' && ending !== 'e' && ending !== 'es';
  let next: string | undefined;
  if (dative || ending === 'em') {
    // "mit 1 großem Ei" / "mit 1 großen Ei" ↔ "mit 2 großen Eiern"
    if (ending === 'er' && noun.gender !== 'feminine') return undefined;
    next = 'en';
  } else if (toMany) {
    if (article) return undefined;
    if (ending === 'e' || ending === 'es') next = 'e';
    // "1 großer Apfel", "1 großen Apfel schälen"; "1 großer Zwiebel" would be another case
    else if (context === 'plain' && !noun.gender) next = 'e';
  } else if (ending === 'en') {
    // without an article only the dative ends like this: "in 2 großen Pfannen"
    if (!article || noun.written === 'dative') next = 'en';
  } else if (ending === 'e' && !article) {
    // "1 mittelgroßer Apfel" or "1 mittelgroßen Apfel schälen": open, so only the other two
    next = noun.gender === 'feminine' ? 'e' : noun.gender === 'neuter' ? 'es' : undefined;
  }
  if (!next) return undefined;
  // "1 vorher geschälter Apfel": only known adjectives change in front of the last word
  const sure = words.every((w, i) => !parts[i] || next === ending || (i === words.length - 1 ? !wordsWithoutEnding.includes(w) : STOP_WORDS.has(w)));
  if (!sure) return undefined;
  return { words: words.map((w, i) => (parts[i] ? parts[i]![1]! + next : w)), dative: next === 'en' };
}

/** Words after the number up to punctuation, with their positions. */
function wordsFrom(text: string, start: number): { word: string; start: number; end: number }[] {
  const out: { word: string; start: number; end: number }[] = [];
  const re = /\s+(\p{L}[\p{L}\p{M}]*(?:-\p{L}[\p{L}\p{M}]*)*)(?![\p{L}\d(/&-])/uy;
  re.lastIndex = start;
  // as many as the search for the ingredient looks at, plus one to see what follows
  for (let m = re.exec(text); m && out.length < 4; m = re.exec(text)) {
    const at = m.index + m[0].length - m[1]!.length;
    out.push({ word: m[1]!, start: at, end: at + m[1]!.length });
  }
  return out;
}

/** English words that may follow the ingredient; after others ("1 egg yolk", "1 lemon wedge") it may be another thing. */
const ENGLISH_AFTER = new Set(['and', 'or', 'with', 'in', 'into', 'on', 'onto', 'to', 'until', 'at', 'for', 'from', 'over', 'then', 'plus', 'per']);

function englishEdits(text: string, start: number, pairs: FormPair[], toMany: boolean): StepWordEdit[] {
  const words = wordsFrom(text, start);
  for (let last = 0; last < Math.min(3, words.length); last++) {
    const after = words[last + 1];
    const closed = after ? ENGLISH_AFTER.has(lower(after.word)) : /^(?:\s*(?:$|[.,;:!?)])|\s+\()/.test(text.slice(words[last]!.end));
    if (!closed) continue;
    for (let first = 0; first <= last; first++) {
      const from = words[first]!.start;
      const to = words[last]!.end;
      const written = text.slice(from, to);
      const pair = pairs.find((p) => (toMany ? p.one : p.many) === lower(written));
      if (pair) return [{ start: from, end: to, text: inCaseOf(written, toMany ? pair.many : pair.one) }];
    }
    return [];
  }
  return [];
}

function germanEdits(text: string, numberStart: number, start: number, pairs: FormPair[], toMany: boolean): StepWordEdit[] {
  const words = wordsFrom(text, start).slice(0, 3);
  const at = words.findIndex((w) => isNoun(w.word));
  if (at < 0) return [];
  const noun = germanNoun(words[at]!.word, pairs);
  // already in the new form ("1 Zwiebeln"): nothing to do
  if (!noun || (noun.written !== 'both' && (noun.written === 'one') !== toMany)) return [];
  const before = text.slice(0, numberStart);
  const between = words.slice(0, at);
  const context = caseBefore(before);
  const adjectives = germanAdjectives(between.map((w) => w.word), noun, toMany, before, context);
  if (!adjectives) return [];
  const next = !toMany ? noun.one : adjectives.dative ? noun.manyDative : noun.many;
  return [...between.map((w, i) => ({ ...w, text: adjectives.words[i]! })), { ...words[at]!, text: next }]
    .filter((e) => e.text !== e.word)
    .map(({ start: s, end, text: t }) => ({ start: s, end, text: t }));
}

/**
 * The words to change after one number, when it goes from one to more than one or back ("½ Zwiebel" is singular,
 * "1–2 Eier" plural). With a unit only the unit changes, never the ingredient after it.
 */
export function stepWordEdits(
  text: string,
  span: { start: number; end: number; unit?: string; ingredientIndex: number },
  many: { before: boolean; after: boolean },
  source: StepWordSource,
): StepWordEdit[] {
  if (many.before === many.after) return [];
  const { language, ingredients, lookup } = source;
  if (span.unit) {
    const unit = getUnit(span.unit);
    const m = /^(\s*)(\p{L}+)(?![\p{L}.-])/u.exec(text.slice(span.end));
    if (!unit || !m) return [];
    const pairs = pairsOf([unit.label.one, unit.label.many, ...unit.aliases], language, true);
    const start = span.end + m[1]!.length;
    const written = m[2]!;
    const pair = pairs.find((p) => (many.after ? p.one : p.many) === lower(written));
    if (!pair) return [];
    let form = many.after ? pair.many : pair.one;
    if (language !== 'en' && many.after && dativePlural(form) !== form) {
      const context = caseBefore(text.slice(0, span.start));
      if (context === 'unclear') return [];
      if (context === 'dative') form = dativePlural(form);
    }
    return [{ start, end: start + written.length, text: inCaseOf(written, form) }];
  }
  const id = ingredients[span.ingredientIndex]?.ingredientId;
  const entry = id ? lookup(id) : undefined;
  if (!entry) return [];
  const pairs = pairsOf([entry.name, ...entry.synonyms], language);
  return language === 'en' ? englishEdits(text, span.end, pairs, many.after) : germanEdits(text, span.start, span.end, pairs, many.after);
}

/**
 * An ingredient name next to a number without unit, in the ingredient list and under "Dafür brauchst du": "Zwiebel" →
 * "Zwiebeln" for more than one, "große Eier" → "großes Ei" for one. The same forms and rules as in the step text, but
 * no sentence around it. Without a sure form the name stays as written.
 */
export function nameForCount(name: string, many: boolean, entry: Ingredient | undefined, language?: Language): string {
  if (!entry) return name;
  const pairs = pairsOf([entry.name, ...entry.synonyms], language);
  const change = (text: string) => {
    const spaced = ` ${text}`;
    let out = spaced;
    const edits = language === 'en' ? englishEdits(spaced, 0, pairs, many) : germanEdits(spaced, 0, 0, pairs, many);
    for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
    return out.slice(1);
  };
  const changed = change(name);
  // "Große Eier": the adjective is capitalised only because it comes first
  const first = /^\p{Lu}\p{Ll}+(?=\s+\p{Lu})/u.exec(name)?.[0];
  if (changed !== name || language === 'en' || !first || !ADJECTIVE.test(lower(first))) return changed;
  // endings in e stay in the plural ("Rote Zwiebeln"); others only for known adjectives (not "Schweizer")
  if (!first.endsWith('e') && !STOP_WORDS.has(lower(first))) return name;
  const small = lower(first) + name.slice(first.length);
  const next = change(small);
  return next === small ? name : next.charAt(0).toUpperCase() + next.slice(1);
}

/** All German singular/plural pairs of an entry, for tests that look through the whole catalog. */
export function germanFormPairs(entry: Pick<Ingredient, 'name' | 'synonyms'>): { one: string; many: string }[] {
  return pairsOf([entry.name, ...entry.synonyms], 'de');
}
