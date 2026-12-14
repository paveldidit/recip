/**
 * Clean-up of raw OCR lines before they are classified.
 *
 * Screenshots of recipe apps (e.g. KptnCook) contain large food photos. Tesseract reads
 * those as lines of random letters ("A gi SS 2 Er iT oy"). Such lines have a low
 * confidence and hardly any real words – that combination is dropped.
 */

const VOWEL = /[aeiouyäöü]/i;
const CONSONANT = /[^aeiouyäöü]/i;

/** "Zwiebel", "schälen", "Kartoffel-Gurken-Salat" – not "ZZ", "iT", "BEE". */
function isRealWord(token: string): boolean {
  const parts = token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').split(/[-–]/);
  return parts.length > 0 && parts.every((p) => /^\p{L}\p{Ll}{2,}$/u.test(p) && VOWEL.test(p) && CONSONANT.test(p));
}

/** Share of the visible characters that belong to real words (0..1). */
export function wordRatio(text: string): number {
  const tokens = text.split(/\s+/).filter(Boolean);
  const total = tokens.reduce((n, t) => n + t.length, 0);
  if (total === 0) return 0;
  const words = tokens.filter(isRealWord).reduce((n, t) => n + t.length, 0);
  return words / total;
}

const STARTS_WITH_AMOUNT = /^(?:\d|[½¼¾⅓⅔])/;

/**
 * Should an OCR line be kept? `confidence` is Tesseract's line confidence (0..100).
 * Sure lines stay; unsure lines only when they consist mostly of real words (or are an
 * amount line that Tesseract was reasonably sure about).
 */
export function keepOcrLine(text: string, confidence: number): boolean {
  const t = text.trim();
  if (!t) return false;
  if (confidence >= 80) return true;
  const ratio = wordRatio(t);
  // very unsure lines need almost only real words: "See = 7A eseei fin? or Aon" from a food photo
  // would otherwise be glued to the step below it (decision 192)
  if (confidence < 40) return ratio >= 0.8;
  if (ratio >= 0.6) return true;
  if (confidence >= 60 && (ratio >= 0.4 || STARTS_WITH_AMOUNT.test(t))) return true;
  return false;
}

export interface RepairedLine {
  text: string;
  /** A fraction was guessed (the denominator was unreadable). */
  uncertain?: boolean;
}

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const VULGAR: Record<string, string> = {
  '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '2/5': '⅖', '3/5': '⅗', '4/5': '⅘',
  '1/6': '⅙', '5/6': '⅚', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞',
};
const digit = (c: string) => String(SUPER.includes(c) ? SUPER.indexOf(c) : SUB.includes(c) ? SUB.indexOf(c) : c);

/**
 * Fractions in small type, when the OCR keeps them: "¹/₄", "1¹/₃", "¹⁄₂", "1⁄4", "1 1⁄3".
 * Known fractions become one character ("¼", "1 ⅓"), others "1/7"; plain "1 1/3" stays as it is.
 */
export function normalizeFractionGlyphs(line: string): string {
  return line.replace(/(\d+\s?)?([⁰¹²³⁴⁵⁶⁷⁸⁹]+|\d+)\s?[/⁄]\s?([₀₁₂₃₄₅₆₇₈₉]+|\d+)/g, (all: string, whole: string | undefined, num: string, den: string) => {
    const small = /[⁰-⁹₀-₉¹²³]/.test(num + den) || all.includes('⁄');
    if (!small) return all;
    const frac = `${[...num].map(digit).join('')}/${[...den].map(digit).join('')}`;
    const glyph = VULGAR[frac] ?? frac;
    return whole ? `${whole.trim()} ${glyph}` : glyph;
  });
}

/**
 * Apps like KptnCook print fractions as small "¹/₂". OCR reads them as "1/,", "1/;",
 * "/," and mixed numbers like "1¹/₃" as "17/2" or "11/;". The denominator is lost, so
 * "½" is used and the line is marked as uncertain.
 */
export function repairOcrFractions(line: string): RepairedLine {
  const t = normalizeFractionGlyphs(line.trim());
  // whole number + broken fraction: "17/2 Süßkartoffeln", "11/; …", "1 1/, …"
  if (/^\d\s1\/\d\b/.test(t)) return { text: t }; // regular "1 1/2"
  const mixed = /^(\d)\s?[17l|]\/[,;.:2]?\s+(?=\S)/.exec(t);
  if (mixed) {
    return { text: `${mixed[1]} ½ ${t.slice(mixed[0].length)}`, uncertain: true };
  }
  // whole number + fraction read as a percent sign: "1%; Möhren", "2 % Gurken"
  const percent = /^(\d)\s?%[,;.:]?\s+(?=\S)/.exec(t);
  if (percent) return { text: `${percent[1]} ½ ${t.slice(percent[0].length)}`, uncertain: true };
  // plain broken fraction: "1/, Zitrone", "/, Gurke", "1/; TL Chili", "Y, Zitrone", "v, TL Chili", "%, Gurke"
  const plain = /^(?:(?:[1l|]?\/)[,;.:]|(?:[Yv¥][,;]|%[,;]?)(?=\s))\s*(?=\S)/.exec(t);
  if (plain) return { text: `½ ${t.slice(plain[0].length)}`, uncertain: true };
  // the denominator survived, the "1" did not: "Y2 TL Salz", "V4 Zitrone", "v3 Bund Dill"
  const denom = /^[YVv¥]([234])\s+(?=\S)/.exec(t);
  if (denom) return { text: `${DENOMINATOR[denom[1]!]!} ${t.slice(denom[0].length)}`, uncertain: true };
  // the numerator survived: "3/, Gurke" can only be ¾, "2/, Bund" only ⅔
  const numer = /^([23])\/[,;.:]\s*(?=\S)/.exec(t);
  if (numer) return { text: `${numer[1] === '3' ? '¾' : '⅔'} ${t.slice(numer[0].length)}`, uncertain: true };
  return { text: t };
}

const DENOMINATOR: Record<string, string> = { '2': '½', '3': '⅓', '4': '¼' };

/** Marks at the edge of a line that come from frames, dividers or check boxes, not from text. */
const EDGE_LEAD = /^[|[\]{}»«_~=]+\s+/;
const EDGE_TRAIL = /\s+[|[\]{}»«_~=]+$|\s*\|$/;
/** A check box or radio button in front of an amount: "O 200 g Mehl", "© 2 Eier". */
const CHECKBOX = /^[oO0©®□☐○◯]\s+(?=\d|[½¼¾⅓⅔])/;

const UNIT_FIX: [RegExp, string][] = [
  [/^(E|T)[Il1|]$/, '$1L'], // "EI", "T1" → EL, TL
  [/^(E|T)l$/, '$1L'], // "El", "Tl"
  [/^q$/, 'g'],
  [/^kq$/, 'kg'],
  [/^(rnl|mI|m1|m\|)$/, 'ml'],
];

/**
 * Amounts and units at the start of a line, as Tesseract misreads them in small print:
 * "l00 g" / "2O0 g" (letter for digit), "I Zwiebel", "2 EI Öl", "200 q", "100 rnl", "2—3".
 * Returns `uncertain` when a digit had to be guessed ("2509 Mehl" → "250 g Mehl").
 */
export function repairOcrAmount(line: string): RepairedLine {
  let t = line.replace(EDGE_LEAD, '').replace(EDGE_TRAIL, '').replace(CHECKBOX, '');
  // a lone "I", "l" or "|" as amount, followed by a unit or a noun
  t = t.replace(/^[Il|](?=\s+(?:EL|TL|g|kg|ml|Stk\.?|Stück|Prise|Bund|Dose|Zehen?|\p{Lu}\p{Ll}))/u, '1');
  // letters inside a number: "l00", "I50", "2O0", "1o"
  t = t.replace(/^([Il|]?)(\d[\dOo]*)(?=\s|(?:g|kg|ml|cl|EL|TL)\b|[.,]\d)/, (all: string, lead: string, num: string) =>
    lead || /[Oo]/.test(num) ? `${lead ? '1' : ''}${num.replace(/[Oo]/g, '0')}` : all,
  );
  if (/^[Il|]\d/.test(t)) t = '1' + t.slice(1);
  // dashes in ranges
  t = t.replace(/^(\d+(?:[.,]\d+)?)\s*[—―−]\s*(\d)/, '$1–$2');
  // misread unit right after the amount
  t = t.replace(/^(\d+(?:[.,]\d+)?(?:–\d+(?:[.,]\d+)?)?|[½¼¾⅓⅔])(\s*)(\S+)(?=\s|$)/, (all: string, amount: string, space: string, unit: string) => {
    for (const [re, to] of UNIT_FIX) if (re.test(unit)) return `${amount}${space}${unit.replace(re, to)}`;
    return all;
  });
  // "g" read as "9": "2509 Mehl" (no recipe needs 2509 of something) → "250 g Mehl", guessed
  const nine = /^(\d{1,2}[05])9(?=\s+\p{Lu})/u.exec(t);
  if (nine && Number(nine[1]) >= 10) return { text: `${nine[1]} g${t.slice(nine[0].length)}`, uncertain: true };
  return { text: t };
}

/**
 * A clock icon behind a highlighted time (KptnCook: "1 min" in orange with a stopwatch, decision 222)
 * is read as "©", "®" or "@": "ca. 4 min © kochen" → "ca. 4 min kochen".
 */
const TIMER_ICON = /(\d\s*(?:min\.?|minuten?|mins?|std\.?|stunden?|sek\.?|sekunden?|h))\s*[©®@⏱⌚](?=\s|[.,;:]|$)/giu;

/**
 * Character mix-ups inside the text: "ß" read as "B" ("SüBkartoffel", "heiB"), the degree sign
 * read as "*", "'", "o" or "0" ("200 *C", "2000C" → "200 °C") and a clock icon after a time.
 */
export function repairOcrCharacters(line: string): string {
  return line
    .replace(TIMER_ICON, '$1')
    .replace(/(?<=\p{Ll})B(?=\p{Ll}|[^\p{L}]|$)/gu, 'ß')
    .replace(/\b(\d{3})[0oO]\s?C(?!\p{L})/gu, '$1 °C')
    .replace(/\b(\d{2,3})\s?[*'’º°]\s?C(?!\p{L})/gu, '$1 °C')
    .replace(/\b(\d{2,3})\s+C(?!\p{L})/gu, '$1 °C');
}

/** All repairs of one OCR line in order: characters, amount, fractions. */
export function repairOcrLine(line: string): RepairedLine {
  const amount = repairOcrAmount(repairOcrCharacters(repairOcrUmlauts(line.replace(/\s+/g, ' ').trim())));
  const fraction = repairOcrFractions(amount.text);
  return { text: fraction.text, ...(amount.uncertain || fraction.uncertain ? { uncertain: true } : {}) };
}

/**
 * Tesseract often reads "ü" as "ii" ("Stiicke"). German has practically no "ii" inside
 * a word, except a few loan words that are kept.
 */
export function repairOcrUmlauts(line: string): string {
  return line.replace(/\p{L}*ii\p{L}*/gu, (w) => (/^(shii|hawaii|radii)/i.test(w) || /^\p{Lu}+$/u.test(w) ? w : w.replace(/(?<=\p{L})ii(?=\p{L})/gu, 'ü')));
}

/** Single letters that are real words in titles ("Pasta à la …", "Brot & Butter"). */
const SINGLE_OK = new Set(['a', 'à', 'e', 'o', 'y', '&', '+']);

/**
 * Does an OCR line look misread? Used to mark title lines: many special characters, stray single
 * letters ("Kar t ffel n") or digits inside words ("K4rtoffeln"). Normal titles with numbers
 * ("3-Zutaten-Brot") are not flagged.
 */
export function looksGarbled(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  const visible = t.replace(/\s+/g, '');
  const special = visible.replace(/[\p{L}\d\-'’(),.!?:&+]/gu, '').length;
  if (special / visible.length > 0.1) return true;
  const tokens = t.split(/\s+/).map((w) => w.replace(/^[^\p{L}\d&+]+|[^\p{L}\d&+]+$/gu, '')).filter(Boolean);
  if (tokens.some((w) => w.length === 1 && /\p{L}/u.test(w) && !SINGLE_OK.has(w.toLowerCase()))) return true;
  return tokens.some((w) => w.split(/[-–]/).some((p) => /\p{L}/u.test(p) && /\d/.test(p) && !/^\d+(er|x|g|kg|ml|l)$/i.test(p)));
}
