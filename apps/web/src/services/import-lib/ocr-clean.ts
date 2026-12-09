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
  return { text: t };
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
