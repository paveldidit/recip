import { foldText, isStepTransition, type ImportedIngredientLine } from '@recip/shared';
import { looksGarbled, repairOcrLine } from './ocr-clean';
import { sameLine } from './ocr-merge';

export type LineKind = 'title' | 'ingredient' | 'step' | 'ignore';

export interface ClassifiedLine {
  text: string;
  kind: LineKind;
  /** OCR could not read the amount exactly (e.g. a small fraction) – please check. */
  uncertain?: boolean;
  /** The text looks misread (special characters, single letters, digits in words) – shown for title lines. */
  textUncertain?: boolean;
  /**
   * Only when the OCR delivered line positions (decision 214): true when the line starts a new text
   * block on the screenshot (clearly more space above it, a photo above it, a new screenshot without
   * overlap). `assembleRecipe` then starts a new step only at such a line, a step number or after a
   * line that is no step. Missing without positions (AI, tests): the sentence-end rule applies.
   */
  blockStart?: boolean;
}

/** An OCR line for {@link classifyLines}: the text, or the text with its block start (decision 214). */
export type OcrTextLine = string | { text: string; blockStart?: boolean };

export interface Classification {
  lines: ClassifiedLine[];
  servings?: number;
}

const UNITS =
  'g|gr|kg|mg|ml|l|cl|dl|el|tl|stk|st|stück|stücke|prise|prisen|bund|bünde|dose|dosen|pck|pkg|pck\\.|päckchen|packung|scheibe|scheiben|zehe|zehen|zweig|zweige|tasse|tassen|becher|handvoll|msp|messerspitze|glas|gläser|blatt|blätter|kopf|köpfe|stange|stangen|würfel|spritzer|schuss|cup|cups|tbsp|tsp|oz|lb';
const AMOUNT = '(?:\\d+(?:[.,]\\d+)?(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?|\\d+\\s*[½¼¾⅓⅔]|[½¼¾⅓⅔]|\\d+\\/\\d+)';
const startsWithAmount = new RegExp(`^${AMOUNT}\\s*(?:(?:${UNITS})\\.?(?=\\s|$))?\\s*\\S`, 'i');
const startsWithAmountUnit = new RegExp(`^${AMOUNT}\\s*(?:${UNITS})\\.?(?=\\s|$)`, 'i');
const STARTS_WITH_TIME = new RegExp(`^${AMOUNT}\\s*(?:minuten|minute|min\\.?|stunden|stunde|std\\.?)(?=\\s|$)`, 'i');
const endsWithAmount = new RegExp(`^(.*?\\S)\\s+(${AMOUNT})\\s*(${UNITS})?\\.?$`, 'i');

/** Headings of an ingredient block: "Zutaten für 2 Portionen", "Aus dem Vorrat" (short lines only, see isHeading). */
const HEADING_INGREDIENTS = /^(zutaten|vorrat|aus (dem|deinem) vorrat|grundzutaten|basiszutaten|ingredients)\s*(?:\(.*\)|(?:für|for)\b.*)?\s*:?$/i;
/** Kitchen equipment is listed like ingredients ("1 Backblech") but is none. */
const HEADING_EQUIPMENT = /^(utensilien|küchenutensilien|kochutensilien|küchenhelfer|equipment|das brauchst du an utensilien)\s*:?$/i;
const HEADING_STEPS = /^(zubereitung|anleitung|schritte?|so geht'?s|kochen)$/i;
const SERVINGS = /(?:für\s+)?(\d{1,2})\s*(?:portion(?:en)?|personen|pers\.?)\b/i;
const NOISE = [
  /^\d{1,2}[:.]\d{2}$/, // clock in the status bar
  /^\d{1,2}:\d{2}(\s+\S{1,8}){0,3}$/, // clock + status icons ("05:01 A229]")
  /^\d{1,3}\s?%$/, // battery
  /^(lte|5g|4g|wifi|wlan)$/i,
  /^(schritt\s*)?\d{1,2}\s*(von|of|\/)\s*\d{1,2}$/i, // step counter "Schritt 2 von 7", "2 / 7"
  /^(teilen|speichern|favorit(en)?|merken|einkaufsliste|zur einkaufsliste|jetzt kochen|alle zutaten|portionen|personen|weiter|zurück|premium|werbung|neu)$/i,
  /^(schwierigkeit|einfach|mittel|schwer|leicht|zeit|dauer|arbeitszeit|gesamtzeit|kochzeit)\b/i,
  /^(nährwerte|kalorien|brennwert|kcal|protein|eiweiß|kohlenhydrate|fett|ballaststoffe|zucker)\b/i,
  // recipe-app buttons and footers (KptnCook and others)
  /(würden es wieder kochen|mal gekocht|schritte ansehen|als gekocht markieren)/i,
  /^(gespeichert|fertig|guten appetit!?)$/i, // transitions ("Alles parat?") via isStepTransition, decision 213
  /^[\d\s]*(min|std|h|minuten|stunden|kcal)\.?$/i, // "30 Min", "450 kcal"
  /^(ca\.?\s*)?\d+\s*(min|minuten|std)\.?(\s*(gesamt|aktiv|arbeitszeit))?$/i,  // social media posts (Instagram, TikTok, Facebook …), U15
  /^@[\w.]+/, // "@kochlisa · 2 Tage"
  /^[\w.]+\s*[·•]\s*(\d+\s*\p{L}+\.?|folgen|follow)/iu, // "kochlisa · 2 Std."
  /^(vor\s+)?\d+\s*(sek|sekunden|min|std|h|t|tag|tage|tagen|w|woche|wochen|j|jahr|jahre|jahren|d)\.?(\s+her)?$/i,
  /^[^\p{L}\d]*\d+(?:[.,]\d+)?\s*(?:k|tsd\.?|mio\.?|m)?(?:[^\p{L}\d]+\d+(?:[.,]\d+)?\s*(?:k|tsd\.?|mio\.?|m)?)*[^\p{L}\d]*$/iu, // "12,4K", "♥ 1.234  💬 56"
  /\b(likes?|gefällt\s+\d|kommentare?|comments?|follower|followers|abonnent(en)?|aufrufe|views|antworten|reply|replies)\b/i,
  /^(folgen|follow|following|abonnieren|subscribe|mehr( anzeigen)?|more|übersetzung anzeigen|see translation|original(-|\s)?audio|gesponsert|sponsored|share|senden|send|link in bio)$/i,
  /^(\.\.\.|…)\s*(mehr|more)$/i,
  /^(#[\p{L}\d_]+[\s,]*)+$/u, // hashtags only
];

/** Bullets and emoji in front of a line ("• 200 g Mehl", "🧅 1 Zwiebel"). */
const LEADING_MARKS = /^(?:[\p{Extended_Pictographic}•·▪◦*✓✔➡→]|\u{FE0F}|\u{200D}|[-–](?=\s))+\s*/u;


const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
const UNIT_WORD = new RegExp(`^(?:${UNITS})\\.?$`, 'i');
/** Abbreviations that end with a dot inside a sentence ("25 Min. backen", "ca. 200 g"). */
const ABBREVIATION = /(?:^|[\s(])(?:min|std|sek|ca|bzw|evtl|ggf|z\.\s?b|u\.\s?a|pck|pkg|stk|tl|el|msp|gr|max|mind|inkl)\.$/i;
const endsSentence = (s: string) => /[.!?]["”)]?$/.test(s) && !ABBREVIATION.test(s);

/** Folded words (≥ 3 letters) of a line, without units. */
function nameWords(line: string): string[] {
  return foldText(line)
    .split(/[^a-z0-9ß]+/)
    .filter((w) => w.length >= 3 && !/\d/.test(w) && !UNIT_WORD.test(w));
}

/**
 * Recipe apps repeat the ingredients of each step in small labels next to the step text
 * ("2 EL Olivenöl", "Petersilie", "Cashewker-" / "ne,"). Such a line consists only of
 * amounts, units and (parts of) ingredient names that are already in the list.
 */
function isIngredientLabel(line: string, known: Set<string>): boolean {
  if (known.size === 0 || /\p{L},\s+\p{L}/u.test(line)) return false; // "Salz, Pfeffer, Öl …" is a sentence
  const words = nameWords(line);
  if (words.length === 0) return /\d|[½¼¾⅓⅔]/.test(line) || line.replace(/[^\p{L}]/gu, '').length <= 2;
  return words.every((w) => {
    if (known.has(w)) return true;
    for (const k of known) if (k.includes(w) || (w.length >= 5 && w.includes(k))) return true;
    return false;
  });
}
const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length;

/** "1. Zwiebel schälen …", "2) …", "Schritt 3: …" */
export function isNumberedStep(line: string): boolean {
  return /^(?:schritt\s*)?\d{1,2}\s*[.):]\s*\S/i.test(line) && !/^\d{1,2}[.,]\d/.test(line);
}

export function stripStepNumber(line: string): string {
  return line.replace(/^(?:schritt\s*)?\d{1,2}\s*[.):]?\s+/i, '').trim();
}

/** Does the line look like "250 g Mehl", "2 Zwiebeln" or "Mehl 250 g"? */
export function looksLikeIngredient(line: string): boolean {
  const l = line.trim();
  if (!l || /[.!?]$/.test(l) && wordCount(l) > 4) return false;
  // "40 Minuten backen.", "20 Min. ruhen lassen." – a time at the start of a sentence (decision 221)
  if (STARTS_WITH_TIME.test(l) && endsSentence(l)) return false;
  if (startsWithAmountUnit.test(l)) return true;
  if (startsWithAmount.test(l) && !isNumberedStep(l)) return wordCount(l) <= 6;
  const m = endsWithAmount.exec(l);
  return !!m && wordCount(m[1]!) <= 4 && (!!m[3] || /\d/.test(m[2]!));
}

/** Moves an amount at the end ("Mehl 250 g") to the front ("250 g Mehl") – what the parser expects. */
export function normalizeIngredientLine(line: string): string {
  const l = line.trim().replace(/\s+/g, ' ');
  if (startsWithAmount.test(l)) return l;
  const m = endsWithAmount.exec(l);
  if (!m) return l;
  return `${m[2]!}${m[3] ? ` ${m[3]}` : ''} ${m[1]!}`.trim();
}

/** A heading is a short line, not a sentence: "Zutaten in eine Schüssel geben." is a step. */
const isHeading = (line: string, re: RegExp) => re.test(line) && wordCount(line) <= 5 && !/\.$/.test(line);

/** Only an amount, maybe with unit: "200 g", "½", "2 EL" (the name is in another column). */
const AMOUNT_ONLY = new RegExp(`^${AMOUNT}\\s*(?:(?:${UNITS})\\.?)?$`, 'i');
/** Only a name: "Mehl", "rote Linsen" – no digits, no sentence. */
const isNameOnly = (line: string) => !/[\d½¼¾⅓⅔]/.test(line) && letters(line) >= 2 && wordCount(line) <= 5 && !/[.!?:]$/.test(line);

/**
 * Fixes ingredient lines that the OCR split up (runs after the classification):
 * - Amount and name in two columns: Tesseract reads "200 g" / "Mehl" as separate lines, or a
 *   whole column of amounts before the column of names. N amounts followed by names are paired in
 *   order. If the counts differ the pairing is a guess and the lines are marked as uncertain;
 *   amounts without a name are ignored.
 * - A name wrapped at a hyphen ("2 Frühlingszwie-" / "beln") or a note on the next line
 *   ("200 g Feta" / "(oder Hirtenkäse)") is joined to its line.
 */
function repairSplitIngredients(lines: ClassifiedLine[]): ClassifiedLine[] {
  const out: ClassifiedLine[] = [];
  const isIng = (l: ClassifiedLine | undefined) => l?.kind === 'ingredient';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!isIng(line) || !AMOUNT_ONLY.test(line.text)) {
      out.push(line);
      continue;
    }
    let a = i;
    while (isIng(lines[a + 1]) && AMOUNT_ONLY.test(lines[a + 1]!.text)) a++;
    let n = a;
    while (isIng(lines[n + 1]) && isNameOnly(lines[n + 1]!.text)) n++;
    const amounts = lines.slice(i, a + 1);
    const names = lines.slice(a + 1, n + 1);
    const prev = out[out.length - 1];
    if (names.length === 0 && amounts.length === 1 && isIng(prev) && isNameOnly(prev!.text)) {
      // name column first: "Mehl" / "200 g"
      out[out.length - 1] = { ...prev!, text: `${line.text} ${prev!.text}`, ...(line.uncertain ? { uncertain: true } : {}) };
      continue;
    }
    const guessed = amounts.length > 1 && names.length !== amounts.length;
    amounts.forEach((amt, k) => {
      const name = names[k];
      if (!name) out.push({ ...amt, kind: 'ignore' });
      else out.push({ ...amt, text: `${amt.text} ${name.text}`, ...(guessed || amt.uncertain || name.uncertain ? { uncertain: true } : {}) });
    });
    out.push(...names.slice(amounts.length));
    i = n;
  }
  const joined: ClassifiedLine[] = [];
  for (const line of out) {
    const prev = joined[joined.length - 1];
    if (isIng(line) && isIng(prev) && (/\p{L}-$/u.test(prev!.text) || /^\(.*\)$/.test(line.text))) {
      const text = /-$/.test(prev!.text) ? (/^\p{Ll}/u.test(line.text) ? prev!.text.slice(0, -1) + line.text : prev!.text + line.text) : `${prev!.text} ${line.text}`;
      joined[joined.length - 1] = { ...prev!, text, ...(line.uncertain ? { uncertain: true } : {}) };
    } else joined.push(line);
  }
  return joined;
}

function isNoise(line: string): boolean {
  if (letters(line) + (line.match(/\d/g) ?? []).length < 2) return true; // dots, bullets, single glyphs
  return isStepTransition(line) || NOISE.some((r) => r.test(line.trim()));
}

/**
 * Pre-classifies OCR lines of a typical recipe-app screenshot: title at the top,
 * "Zutaten für 2 Portionen" + ingredient lines with amounts, numbered steps and UI noise.
 */
export function classifyLines(rawLines: readonly OcrTextLine[]): Classification {
  const out: ClassifiedLine[] = [];
  let section: 'none' | 'ingredients' | 'equipment' | 'steps' = 'none';
  /** Title lines, to drop the title when it repeats in a sticky header on later screenshots. */
  const titles: string[] = [];
  let haveTitle = false;
  let servings: number | undefined;
  const state = { prev: 'ignore' as LineKind, last: 'ignore' as LineKind };
  /** Words of the ingredients seen so far (to recognise repeated ingredient labels). */
  const known = new Set<string>();
  let seenStep = false;
  /** The last step line ended a sentence – a new line would start a new step. */
  let stepClosed = true;
  /** A skipped (empty) line started a block: the next line starts it instead. */
  let pendingBlock = false;

  for (const item of rawLines) {
    const raw = typeof item === 'string' ? item : item.text;
    const block = typeof item === 'string' ? undefined : item.blockStart;
    const repaired = repairOcrLine(raw.replace(/\s+/g, ' ').trim().replace(LEADING_MARKS, ''));
    const text = repaired.text;
    if (!text) {
      if (block) pendingBlock = true;
      continue;
    }
    const blockStart = block === undefined ? undefined : block || pendingBlock;
    pendingBlock = false;
    const push = (kind: LineKind) => {
      out.push({
        text,
        kind,
        ...(repaired.uncertain && kind === 'ingredient' ? { uncertain: true } : {}),
        ...(kind === 'title' && looksGarbled(text) ? { textUncertain: true } : {}),
        ...(blockStart !== undefined ? { blockStart } : {}),
      });
      state.last = kind;
      if (kind !== 'ignore') state.prev = kind;
      if (kind === 'ingredient') nameWords(text).forEach((w) => known.add(w));
      if (kind === 'title') titles.push(text);
      if (kind === 'step') {
        seenStep = true;
        stepClosed = endsSentence(text);
      }
    };

    const sv = SERVINGS.exec(text);
    if (isHeading(text, HEADING_INGREDIENTS)) {
      if (sv) servings = Number(sv[1]);
      section = 'ingredients';
      push('ignore');
      continue;
    }
    if (sv && wordCount(text) <= 4) {
      servings ??= Number(sv[1]);
      push('ignore');
      continue;
    }
    if (HEADING_STEPS.test(text)) {
      section = 'steps';
      push('ignore');
      continue;
    }
    if (isHeading(text, HEADING_EQUIPMENT)) {
      section = 'equipment';
      push('ignore');
      continue;
    }
    // "Alles parat?" works like the heading "Zubereitung": the steps follow, no title after it (decision 220)
    if (isStepTransition(text)) {
      section = 'steps';
      haveTitle = true;
      push('ignore');
      continue;
    }
    // a lone amount in the amount column ("1", "½") – would otherwise count as noise
    if ((section === 'ingredients' || state.last === 'ingredient') && AMOUNT_ONLY.test(text)) {
      push('ingredient');
      continue;
    }
    if (isNoise(text)) {
      push('ignore');
      continue;
    }
    // the title again, in the header of a later screenshot
    if (titles.length > 0 && state.last !== 'title' && [...titles, joinTitleLines(out)].some((t) => sameLine(t, text))) {
      push('ignore');
      continue;
    }

    const ingredientLike = looksLikeIngredient(text);
    if (section === 'equipment') {
      // "1 Backblech", "Schüssel" – ignored until a heading or the first sentence
      if (isNumberedStep(text) || wordCount(text) >= 6 || endsSentence(text)) {
        section = 'steps';
        push('step');
      } else push('ignore');
      continue;
    }
    // labels repeated next to a step, once the step text is complete
    if (seenStep && stepClosed && !isNumberedStep(text) && !endsSentence(text) && (ingredientLike || wordCount(text) <= 4) && isIngredientLabel(text, known)) {
      push('ignore');
      continue;
    }
    // an open step goes on in the next line, also when it starts with a number ("40 Minuten backen."), decision 221;
    // with line positions only within the same text block
    if (state.last === 'step' && !stepClosed && blockStart !== true) {
      push('step');
      continue;
    }
    if (section === 'ingredients') {
      // "1. Ofen vorheizen" is a step, "1. 200 g Mehl" an ingredient in a numbered list
      if (isNumberedStep(text) && (wordCount(text) >= 5 || !looksLikeIngredient(stripStepNumber(text)))) {
        section = 'steps';
        push('step');
      } else if (ingredientLike || (wordCount(text) <= 5 && !/[.!?]$/.test(text))) push('ingredient');
      else {
        section = 'steps';
        push('step');
      }
      continue;
    }
    if (section === 'steps') {
      // after a finished step (or none) or in a new text block a short line with an amount is an ingredient ("40 g Butter")
      if (ingredientLike && !isNumberedStep(text) && wordCount(text) <= 4 && (state.prev !== 'step' || stepClosed || blockStart === true)) push('ingredient');
      else if (seenStep && stepClosed && wordCount(text) <= 2 && !endsSentence(text) && !isNumberedStep(text)) push('ignore');
      else push('step');
      continue;
    }

    // No heading seen (yet)
    if (!haveTitle && !ingredientLike && !isNumberedStep(text) && letters(text) >= 3) {
      haveTitle = true;
      push('title');
    } else if (state.last === 'title' && !ingredientLike && !endsSentence(text) && wordCount(text) <= 4 && letters(text) >= 3) {
      push('title'); // title over two lines
    } else if (ingredientLike) push('ingredient');
    else if (isNumberedStep(text) || wordCount(text) >= 6 || (endsSentence(text) && /\.$/.test(text) && wordCount(text) >= 3)) {
      push('step');
    } else if (state.prev === 'step' && !stepClosed) push('step');
    else if (state.prev === 'step' && wordCount(text) <= 2) push('ignore'); // stray word next to a finished step
    else if (state.prev === 'step') push('step');
    else if (state.prev === 'ingredient' && wordCount(text) <= 3) push('ingredient');
    else push('ignore');
  }
  return { lines: repairSplitIngredients(out), ...(servings ? { servings } : {}) };
}

/**
 * One title from all lines assigned to "Titel": consecutive lines form one part (a line ending in a
 * hyphen is joined without space, "Linsen-Gemüse-" + "Eintopf"), separate parts are joined with a space.
 */
function joinTitleLines(lines: ClassifiedLine[]): string {
  let title = '';
  let prevTitle = false;
  for (const l of lines) {
    const isTitle = l.kind === 'title';
    if (isTitle) {
      const text = l.text.trim();
      if (!title) title = text;
      else if (prevTitle && /\p{L}-$/u.test(title)) title += text;
      else title += ` ${text}`;
    }
    prevTitle = isTitle;
  }
  return title.replace(/\s+/g, ' ').trim();
}

export interface AssembledRecipe {
  title: string;
  /** A title line looked misread (see ClassifiedLine.textUncertain). */
  titleUncertain: boolean;
  ingredients: string[];
  /** Ingredient lines (as in `ingredients`) whose amount was guessed by the OCR repair. */
  uncertainIngredients: string[];
  steps: string[];
  /** Per step: the indices (into the given lines) of the lines it was built from, in order (decision 218). */
  stepLines: number[][];
}

/**
 * Builds the result from the (possibly user-corrected) assignments. Step lines that
 * wrap over several screenshot lines are joined. A new step starts at a numbered line, and
 * - with line positions (`blockStart` set, decision 214): at a line that starts a text block, or
 *   after a line that is no step (ingredient bar, ignored line). The end of a sentence alone does
 *   not start a step: KptnCook steps have several sentences and their numbers are not read.
 * - without positions (AI, older drafts): after a line that ends a sentence.
 */
export function assembleRecipe(lines: ClassifiedLine[]): AssembledRecipe {
  const title = joinTitleLines(lines);
  // lines re-assigned to "Titel" by hand are checked as well
  const titleUncertain = lines.some((l) => l.kind === 'title' && (l.textUncertain || looksGarbled(l.text)));
  const ingredientRows = lines.filter((l) => l.kind === 'ingredient').map((l) => ({ text: normalizeIngredientLine(l.text), uncertain: !!l.uncertain }));
  const ingredients = ingredientRows.map((l) => l.text);
  const uncertainIngredients = ingredientRows.filter((l) => l.uncertain).map((l) => l.text);
  const steps: string[] = [];
  const stepLines: number[][] = [];
  let open = false;
  /** A line that is no step came after the last step line. */
  let interrupted = false;
  for (const [index, l] of lines.entries()) {
    if (l.kind !== 'step') {
      interrupted = true;
      continue;
    }
    const numbered = isNumberedStep(l.text);
    const text = numbered ? stripStepNumber(l.text) : l.text;
    const newStep = l.blockStart === undefined ? !open : l.blockStart || interrupted;
    interrupted = false;
    if (steps.length === 0 || numbered || newStep) {
      steps.push(text);
      stepLines.push([index]);
    } else {
      const last = steps.length - 1;
      const joined = steps[last]!.endsWith('-') && !/\s-$/.test(steps[last]!) ? steps[last]!.slice(0, -1) + text : `${steps[last]!} ${text}`;
      steps[last] = joined;
      stepLines[last]!.push(index);
    }
    open = !endsSentence(text);
  }
  return { title, titleUncertain, ingredients, uncertainIngredients, steps, stepLines };
}

/**
 * Ingredient lines for an import: lines listed in `guessed` (the `uncertainIngredients` of
 * {@link assembleRecipe}, compared by text) keep the "Menge geraten" mark.
 */
export function ingredientLines(texts: readonly string[], guessed: readonly string[]): ImportedIngredientLine[] {
  return texts.map((text) => ({ text, ...(guessed.includes(text) ? { amountUncertain: true } : {}) }));
}
