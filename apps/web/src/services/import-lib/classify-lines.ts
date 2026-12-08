export type LineKind = 'title' | 'ingredient' | 'step' | 'ignore';

export interface ClassifiedLine {
  text: string;
  kind: LineKind;
}

export interface Classification {
  lines: ClassifiedLine[];
  servings?: number;
}

const UNITS =
  'g|gr|kg|mg|ml|l|cl|dl|el|tl|stk|st|stück|stücke|prise|prisen|bund|bünde|dose|dosen|pck|pkg|pck\\.|päckchen|packung|scheibe|scheiben|zehe|zehen|zweig|zweige|tasse|tassen|becher|handvoll|msp|messerspitze|glas|gläser|blatt|blätter|kopf|köpfe|stange|stangen|würfel|spritzer|schuss|cup|cups|tbsp|tsp|oz|lb';
const AMOUNT = '(?:\\d+(?:[.,]\\d+)?(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?|\\d+\\s*[½¼¾⅓⅔]|[½¼¾⅓⅔]|\\d+\\/\\d+)';
const startsWithAmount = new RegExp(`^${AMOUNT}\\s*(?:(?:${UNITS})\\.?(?=\\s|$))?\\s*\\S`, 'i');
const startsWithAmountUnit = new RegExp(`^${AMOUNT}\\s*(?:${UNITS})\\.?(?=\\s|$)`, 'i');
const endsWithAmount = new RegExp(`^(.*?\\S)\\s+(${AMOUNT})\\s*(${UNITS})?\\.?$`, 'i');

const HEADING_INGREDIENTS = /^zutaten\b/i;
const HEADING_STEPS = /^(zubereitung|anleitung|schritte?|so geht'?s|kochen)$/i;
const SERVINGS = /(?:für\s+)?(\d{1,2})\s*(?:portion(?:en)?|personen|pers\.?)\b/i;
const NOISE = [
  /^\d{1,2}[:.]\d{2}$/, // clock in the status bar
  /^\d{1,3}\s?%$/, // battery
  /^(lte|5g|4g|wifi|wlan)$/i,
  /^(teilen|speichern|favorit(en)?|merken|einkaufsliste|zur einkaufsliste|jetzt kochen|alle zutaten|portionen|personen|weiter|zurück|premium|werbung|neu)$/i,
  /^(schwierigkeit|einfach|mittel|schwer|leicht|zeit|dauer|arbeitszeit|gesamtzeit|kochzeit)\b/i,
  /^(nährwerte|kalorien|brennwert|kcal|protein|eiweiß|kohlenhydrate|fett|ballaststoffe|zucker)\b/i,
  /^[\d\s]*(min|std|h|minuten|stunden|kcal)\.?$/i, // "30 Min", "450 kcal"
  /^(ca\.?\s*)?\d+\s*(min|minuten|std)\.?(\s*(gesamt|aktiv|arbeitszeit))?$/i,
];

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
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

function isNoise(line: string): boolean {
  if (letters(line) + (line.match(/\d/g) ?? []).length < 2) return true; // dots, bullets, single glyphs
  return NOISE.some((r) => r.test(line.trim()));
}

/**
 * Pre-classifies OCR lines of a typical recipe-app screenshot: title at the top,
 * "Zutaten für 2 Portionen" + ingredient lines with amounts, numbered steps and UI noise.
 */
export function classifyLines(rawLines: string[]): Classification {
  const out: ClassifiedLine[] = [];
  let section: 'none' | 'ingredients' | 'steps' = 'none';
  let haveTitle = false;
  let servings: number | undefined;
  const state = { prev: 'ignore' as LineKind };

  for (const raw of rawLines) {
    const text = raw.trim().replace(/\s+/g, ' ');
    if (!text) continue;
    const push = (kind: LineKind) => {
      out.push({ text, kind });
      if (kind !== 'ignore') state.prev = kind;
    };

    const sv = SERVINGS.exec(text);
    if (HEADING_INGREDIENTS.test(text)) {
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
    if (isNoise(text)) {
      push('ignore');
      continue;
    }

    const ingredientLike = looksLikeIngredient(text);
    if (section === 'ingredients') {
      if (isNumberedStep(text) && wordCount(text) >= 5) {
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
      push(ingredientLike && !isNumberedStep(text) && wordCount(text) <= 4 && state.prev !== 'step' ? 'ingredient' : 'step');
      continue;
    }

    // No heading seen (yet)
    if (!haveTitle && !ingredientLike && !isNumberedStep(text) && letters(text) >= 3) {
      haveTitle = true;
      push('title');
    } else if (ingredientLike) push('ingredient');
    else if (isNumberedStep(text) || wordCount(text) >= 6) {
      push('step');
    } else if (state.prev === 'step') push('step');
    else if (state.prev === 'ingredient' && wordCount(text) <= 3) push('ingredient');
    else push('ignore');
  }
  return { lines: out, ...(servings ? { servings } : {}) };
}

export interface AssembledRecipe {
  title: string;
  ingredients: string[];
  steps: string[];
}

/**
 * Builds the result from the (possibly user-corrected) assignments. Step lines that
 * wrap over several screenshot lines are joined: a new step starts at a numbered line
 * or after a line that ends a sentence.
 */
export function assembleRecipe(lines: ClassifiedLine[]): AssembledRecipe {
  const title = lines.filter((l) => l.kind === 'title').map((l) => l.text).join(' ').trim();
  const ingredients = lines.filter((l) => l.kind === 'ingredient').map((l) => normalizeIngredientLine(l.text));
  const steps: string[] = [];
  let open = false;
  for (const l of lines) {
    if (l.kind !== 'step') continue;
    const numbered = isNumberedStep(l.text);
    const text = numbered ? stripStepNumber(l.text) : l.text;
    if (!open || numbered) {
      steps.push(text);
    } else {
      const last = steps.length - 1;
      const joined = steps[last]!.endsWith('-') && !/\s-$/.test(steps[last]!) ? steps[last]!.slice(0, -1) + text : `${steps[last]!} ${text}`;
      steps[last] = joined;
    }
    open = !/[.!?]["”)]?$/.test(text);
  }
  return { title, ingredients, steps };
}
