/**
 * Clean-up of raw OCR lines before they are classified.
 *
 * Screenshots of recipe apps (e.g. KptnCook) contain large food photos. Tesseract reads
 * those as lines of random letters ("A gi SS 2 Er iT oy"). Such lines have a low
 * confidence and hardly any real words – that combination is dropped.
 */

const VOWEL = /[aeiouyäöü]/i;
const CONSONANT = /[^aeiouyäöü]/i;

/** "Zwiebel", "schälen", "Radicchio-Fenchel-Salat" – not "ZZ", "iT", "BEE". */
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

/**
 * Apps like KptnCook print fractions as small "¹/₂". OCR reads them as "1/,", "1/;",
 * "/," and mixed numbers like "1¹/₃" as "17/2" or "11/;". The denominator is lost, so
 * "½" is used and the line is marked as uncertain.
 */
export function repairOcrFractions(line: string): RepairedLine {
  const t = line.trim();
  // whole number + broken fraction: "17/2 Süßkartoffeln", "11/; …", "1 1/, …"
  if (/^\d\s1\/\d\b/.test(t)) return { text: t }; // regular "1 1/2"
  const mixed = /^(\d)\s?[17l|]\/[,;.:2]?\s+(?=\S)/.exec(t);
  if (mixed) {
    return { text: `${mixed[1]} ½ ${t.slice(mixed[0].length)}`, uncertain: true };
  }
  // plain broken fraction: "1/, Zitrone", "/, Fenchel", "1/; TL Chili"
  const plain = /^(?:[1l|]?\/)[,;.:]\s*(?=\S)/.exec(t);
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
