import { allUnitAliases, findUnit, getUnit, roundMetric, toMetric } from './units';

export interface ParsedIngredient {
  raw: string;
  amount?: number;
  amountMax?: number;
  /** Unit id as in config/units (may be imperial before metric conversion). */
  unit?: string;
  /** Ingredient name without amount, unit and note. */
  name: string;
  note?: string;
  optional?: boolean;
}

const FRACTIONS: Record<string, number> = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
  '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6, '⅚': 5 / 6, '⅐': 1 / 7, '⅑': 1 / 9, '⅒': 0.1,
};
const FRAC_CHARS = Object.keys(FRACTIONS).join('');

/** Parses a number token: "1", "1,5", "1.5", "½", "1 ½", "1½", "1/2", "1 1/2". */
export function parseNumber(token: string): number | undefined {
  const t = token.trim().replace(',', '.');
  let m = new RegExp(`^(\\d+)?\\s*([${FRAC_CHARS}])$`).exec(t);
  if (m) return (m[1] ? Number(m[1]) : 0) + FRACTIONS[m[2]!]!;
  m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[2]) === 0 ? undefined : Number(m[1]) / Number(m[2]);
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  return undefined;
}

/** Regex source for one amount: "2", "1,5", "½", "1 ½", "1/2", "1 1/2". */
export const NUMBER_PATTERN = String.raw`(?:\d+\s+\d+/\d+|\d+/\d+|\d*\s*[${FRAC_CHARS}]|\d+(?:[.,]\d+)?)`;
/** Regex source for the separator of a range: "1–2", "1 bis 2", "1 or 2". */
export const RANGE_SEPARATOR_PATTERN = String.raw`(?:\s*[-–—]\s*|\s+(?:bis|to|or|oder)\s+)`;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const WORD_NUMBERS: Record<string, number> = {
  zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwölf: 12,
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12,
};

/** Size words with their German inflections, folded to one canonical word ("große" → "groß"). */
const SIZE_BASES: Record<string, string> = {
  klein: 'klein', groß: 'groß', gross: 'groß', mittelgroß: 'mittelgroß', mittelgross: 'mittelgroß', gehäuft: 'gehäuft', gestrichen: 'gestrichen',
};
const SIZE_MODS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(SIZE_BASES).flatMap(([base, size]) => ['', 'e', 'er', 'es', 'en'].map((end) => [base + end, size]))),
  mittlere: 'mittelgroß', mittlerer: 'mittelgroß', mittleres: 'mittelgroß', mittleren: 'mittelgroß',
  small: 'small', large: 'large', medium: 'medium', big: 'large', heaping: 'heaping', heaped: 'heaped', level: 'level', scant: 'scant',
  rounded: 'rounded', generous: 'generous',
};
const SIZE = `(?:${Object.keys(SIZE_MODS).map(escapeRe).join('|')})`;
/** One size or a range of two: "große", "mittelgroße bis große", "small to medium", "mittel- bis große" (F68). */
const SIZE_RE = new RegExp(String.raw`^(?:(${SIZE}|mittel(?=-))-?(\s+(?:bis|oder|to|or)\s+|\s*[-–]\s*))?(${SIZE})(?=\s|,)`, 'i');
/**
 * After "kleine,": one to three words of which the last is an inflected adjective, then the noun ("feste Tomaten").
 * Words that start a phrase ("in Scheiben", "am besten") do not count; then the comma starts a note as usual.
 */
const ADJECTIVE_NOUN_DE = /^(?!(?:in|im|am|an|aus|mit|ohne|für|zum|zur|nach|von|vom|je|ca|etwa|oder|und)(?![\p{L}]))(?:\p{Ll}+\s+){0,2}\p{Ll}+(?:e|er|es|en)\s+\p{Lu}/u;
/** English has no capitals to go by: two or three words, the last one no participle ("ripe tomatoes", not "finely chopped"). */
const ADJECTIVE_NOUN_EN = /^(?!(?:in|at|about|cut|for|with|without|or|and|plus|to|the|a|an)\s)(?:[a-z-]+(?<!ly)\s+){1,2}(?![a-z-]*(?:ed|ly)\b)[a-z-]{3,}\s*(?:,|\(|$)/;

/**
 * The size words at the start of `text` in canonical form and how many characters they take: "mittelgroße bis große
 * Kartoffeln" → ["mittelgroß bis groß"]. Before a comma only when an adjective and the noun follow ("kleine, feste
 * Tomaten").
 */
export function leadingSizeWords(text: string, lang: 'de' | 'en' = 'de'): { sizes: string[]; length: number } {
  const sizes: string[] = [];
  let length = 0;
  for (;;) {
    const rest = text.slice(length);
    const m = SIZE_RE.exec(rest);
    if (!m) break;
    const after = rest.slice(m[0].length);
    const gap = /^\s*,?\s*/.exec(after)![0];
    if (gap.includes(',') && !(lang === 'en' ? ADJECTIVE_NOUN_EN : ADJECTIVE_NOUN_DE).test(after.slice(gap.length))) break;
    const last = SIZE_MODS[m[3]!.toLowerCase()]!;
    const first = m[1] ? (SIZE_MODS[m[1].toLowerCase()] ?? 'mittelgroß') : undefined;
    const join = m[2]?.trim().toLowerCase() ?? '';
    sizes.push(first ? (/\p{L}/u.test(join) ? `${first} ${join} ${last}` : `${first}–${last}`) : last);
    length += m[0].length + gap.length;
  }
  return { sizes, length };
}

const unitRe = new RegExp(`^(${allUnitAliases().map(escapeRe).join('|')})(?=[\\s,.)(/]|$)\\.?\\s*`, 'i');

/**
 * Abbreviated size words: "kl." always; "gr." only directly before a unit word ("1 gr. Dose"),
 * because "200 gr. Mehl" means grams.
 */
const ABBR_MOD_RE = /^(kl\.?|mittelgr\.)\s+/i;
const ABBR_BIG_RE = /^gr\.\s*(?=\S)/i;
function abbreviatedMod(rest: string): { mod: string; length: number } | undefined {
  const small = ABBR_MOD_RE.exec(rest);
  if (small) return { mod: small[1]!.toLowerCase().startsWith('kl') ? 'klein' : 'mittelgroß', length: small[0].length };
  const big = ABBR_BIG_RE.exec(rest);
  if (big) {
    const um = unitRe.exec(rest.slice(big[0].length));
    const u = um ? findUnit(um[1]!) : undefined;
    if (u && u.kind !== 'mass' && u.kind !== 'volume') return { mod: 'groß', length: big[0].length };
  }
  return undefined;
}

const NO_AMOUNT_PHRASES = new RegExp(
  String.raw`(?:^|[\s,;(])(?:(?:nach\s+(?:belieben|geschmack|bedarf|wunsch)|n\.\s?b\.|n\.\s?g\.|bei\s+bedarf|to\s+taste|as\s+needed|if\s+needed|as\s+desired)\)?)(?=$|[\s,;.)])`,
  'i',
);
const OPTIONAL_RE = /(?:^|[\s,;(–-])(?:\(?\s*optional\s*\)?|evtl\.?|eventuell|if\s+desired|nach\s+wunsch|wenn\s+gewünscht|wenn\s+gewuenscht)(?=$|[\s,;.)])/i;
const VAGUE_LEAD = /^(?:etwas|ein\s+wenig|ein\s+bisschen|ein\s+paar|einige|einen\s+schuss|a\s+little|a\s+few|a\s+bit\s+of|some|a\s+splash\s+of)\s+/i;
/** What an ingredient is for, at the end of the line: "Puderzucker zum Bestäuben", "Butter für die Form". */
const PURPOSE_TAIL = /\s+((?:zum|zur|für\s+(?:die|den|das))\s+\p{L}+(?:\s+\p{L}+)?)\s*$/iu;
const APPROX_LEAD = /^(?:ca\.?|circa|etwa|ungefähr|about|approx\.?|approximately|around)\s+/i;

interface Measure {
  amount: number;
  amountMax?: number;
  unit: string;
  approx: boolean;
}

/** Parses "400 g", "ca. 200 g", "14-ounce", "7 oz" → a measure with a known unit (or undefined). */
function parseMeasure(text: string): Measure | undefined {
  let t = text.trim();
  let approx = false;
  const a = APPROX_LEAD.exec(t);
  if (a) {
    approx = true;
    t = t.slice(a[0].length);
  }
  const m = new RegExp(`^(${NUMBER_PATTERN})(?:${RANGE_SEPARATOR_PATTERN}(${NUMBER_PATTERN}))?\\s*-?\\s*(.+)$`, 'i').exec(t);
  if (!m) return undefined;
  const unitText = m[3]!.replace(/\s*(?:each|je|pro\s+stück)$/i, '').trim().replace(/\.$/, '');
  const unit = findUnit(unitText) ?? findUnit(`${unitText}.`);
  const amount = parseNumber(m[1]!);
  if (!unit || amount === undefined) return undefined;
  const out: Measure = { amount, unit: unit.id, approx };
  if (m[2]) {
    const max = parseNumber(m[2]);
    if (max !== undefined) out.amountMax = max;
  }
  return out;
}

function fmtNum(n: number, lang: 'de' | 'en'): string {
  const s = String(Number(n.toFixed(2)));
  return lang === 'de' ? s.replace('.', ',') : s;
}

function formatMeasure(m: Measure, lang: 'de' | 'en'): string {
  const u = getUnit(m.unit);
  const label = u ? u.label.many : m.unit;
  const num = m.amountMax !== undefined ? `${fmtNum(m.amount, lang)}–${fmtNum(m.amountMax, lang)}` : fmtNum(m.amount, lang);
  return `${m.approx ? 'ca. ' : ''}${num} ${label}`;
}

/**
 * Parses one ingredient line (German or English) into amount, unit, name, note and optional flag.
 *
 * Decisions (kept simple and consistent):
 * - A parenthesised measure never overrides a metric primary amount. If the primary unit is
 *   imperial and the bracket holds a metric measure, the metric one wins ("1 cup (240 ml) water" → 240 ml,
 *   "200 g (7 oz) flour" → 200 g).
 * - Container units (Dose, Glas, Pck., can …) stay the primary unit; the content size goes into the
 *   note as metric ("1 Dose (400 g) Kichererbsen" → 1 Dose, note "400 g"; "1 (14-ounce) can" → note "400 g").
 *   Reason: that is what is bought, and it scales in whole cans.
 * - "etwas", "nach Belieben", "n. B.", "to taste" → no amount; trailing "optional"/"evtl." → `optional`.
 * - Size words (große/kleine/medium …) move into the note: "3 große Kartoffeln" → name "Kartoffeln", note "groß";
 *   a range stays one note ("mittelgroße bis große Kartoffeln" → "mittelgroß bis groß", decision 281).
 * Imperial primary units without a metric alternative stay imperial (see `toMetric` in the pipeline).
 */
export function parseIngredientLine(line: string, opts: { language?: 'de' | 'en' } = {}): ParsedIngredient {
  const lang = opts.language ?? 'de';
  const raw = line.trim();
  let rest = raw
    .replace(/^[-–—•*·▢☐□✓✔►>]+\s*/, '')
    .replace(new RegExp(`^\\d+[.)]\\s+(?=[\\d${FRAC_CHARS}])`), '')
    .replace(/^(\d+)-(\d+\/\d+)/, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  const out: ParsedIngredient = { raw, name: '' };
  const notes: string[] = [];

  if (OPTIONAL_RE.test(rest)) {
    out.optional = true;
    rest = rest.replace(new RegExp(OPTIONAL_RE.source, 'ig'), ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const np = NO_AMOUNT_PHRASES.exec(rest);
  if (np) {
    const phrase = np[0].replace(/^[\s,;(]+/, '').replace(/\)$/, '').trim();
    notes.push(/^n\.\s?b\.$/i.test(phrase) ? 'nach belieben' : phrase.toLowerCase());
    rest = rest.replace(NO_AMOUNT_PHRASES, ' ').replace(/\s+/g, ' ').trim().replace(/^[,;\s]+|[,;\s]+$/g, '');
  }

  // only without a comma note ("2 EL Öl, plus extra zum Braten" keeps its note as written)
  const purpose = rest.includes(',') ? null : PURPOSE_TAIL.exec(rest);
  if (purpose) {
    notes.push(purpose[1]!);
    rest = rest.slice(0, purpose.index).trim();
  }

  rest = rest.replace(APPROX_LEAD, '');
  let leadWordAmount = false;
  const vague = VAGUE_LEAD.exec(rest);
  if (vague) rest = rest.slice(vague[0].length);
  else {
    const half = /^(?:(?:ein|eine|einen|einer|a|an|one)\s+)?(?:halbe|halber|halbes|half(?:\s+an?)?)\s+/i.exec(rest);
    const wordNum = /^([a-zäöüß]+)\s+(?=\S)/i.exec(rest);
    const one = /^(?:ein|eine|einen|einem|einer|one|a|an)\s+(?=\S)/i.exec(rest);
    if (half) {
      out.amount = 0.5;
      rest = rest.slice(half[0].length);
      leadWordAmount = true;
    } else if (wordNum && WORD_NUMBERS[wordNum[1]!.toLowerCase()] !== undefined) {
      out.amount = WORD_NUMBERS[wordNum[1]!.toLowerCase()]!;
      rest = rest.slice(wordNum[0].length);
      leadWordAmount = true;
    } else if (one) {
      out.amount = 1;
      rest = rest.slice(one[0].length);
      leadWordAmount = true;
    }
  }

  if (!leadWordAmount) {
    const times = /^(\d+)\s*x\s+(?=\S)/i.exec(rest);
    if (times) rest = rest.slice(times[0].length).replace(/^/, `${times[1]} `);
    const range = new RegExp(`^(${NUMBER_PATTERN})${RANGE_SEPARATOR_PATTERN}(${NUMBER_PATTERN})(?=\\s|[a-zA-ZäöüÄÖÜß(]|$)\\s*`, 'i').exec(rest);
    const single = new RegExp(`^(${NUMBER_PATTERN})\\s*`).exec(rest);
    if (range && parseNumber(range[1]!) !== undefined && parseNumber(range[2]!) !== undefined) {
      out.amount = parseNumber(range[1]!);
      out.amountMax = parseNumber(range[2]!);
      rest = rest.slice(range[0].length);
    } else if (single && parseNumber(single[1]!) !== undefined) {
      out.amount = parseNumber(single[1]!);
      rest = rest.slice(single[0].length);
    }
  }

  const parens: string[] = [];
  const lead = /^\(([^)]*)\)\s*/.exec(rest);
  if (lead) {
    parens.push(lead[1]!.trim());
    rest = rest.slice(lead[0].length);
  }
  const mods: string[] = [];
  for (;;) {
    const found = leadingSizeWords(rest, lang);
    mods.push(...found.sizes);
    rest = rest.slice(found.length);
    // "1 kl. Bund Koriander", "1 gr. Dose Tomaten"
    const a = out.amount !== undefined || leadWordAmount ? abbreviatedMod(rest) : undefined;
    if (!a) break;
    mods.push(a.mod);
    rest = rest.slice(a.length);
  }
  let unitToken: string | undefined;
  if (out.amount !== undefined || leadWordAmount) {
    const um = unitRe.exec(rest);
    if (um) {
      const u = findUnit(um[1]!);
      if (u) {
        out.unit = u.id;
        unitToken = um[1]!.toLowerCase();
        rest = rest.slice(um[0].length);
      }
    }
  }
  rest = rest.replace(/^(?:of|von)\s+/i, '');

  rest = rest.replace(/\(([^)]*)\)/g, (_, n: string) => {
    parens.push(n.trim());
    return ' ';
  });
  // size words after the unit ("1 Bund kleine Radieschen")
  const inner = leadingSizeWords(rest.trimStart(), lang);
  mods.push(...inner.sizes);
  rest = rest.trimStart().slice(inner.length);
  const comma = rest.indexOf(',');
  let tail = '';
  if (comma >= 0) {
    tail = rest.slice(comma + 1).trim();
    rest = rest.slice(0, comma);
  }
  out.name = rest.replace(/\s+/g, ' ').replace(/^[\s:;*-]+|[\s:;*-]+$/g, '').trim();

  // stick of butter ≈ 113 g
  if ((unitToken === 'stick' || unitToken === 'sticks') && /butter|margarine/i.test(out.name) && out.amount !== undefined) {
    out.unit = 'g';
    out.amount = roundMetric(out.amount * 113);
    if (out.amountMax !== undefined) out.amountMax = roundMetric(out.amountMax * 113);
  }

  const outNotes: string[] = [...mods];
  for (const p of parens) {
    const meas = parseMeasure(p);
    if (!meas) {
      if (p) outNotes.push(p);
      continue;
    }
    const pu = getUnit(out.unit);
    const mu = getUnit(meas.unit);
    const physical = mu?.kind === 'mass' || mu?.kind === 'volume';
    if (!mu || !physical) {
      outNotes.push(p);
    } else if (mu.metric) {
      if (pu && !pu.metric && out.amount !== undefined) {
        out.amount = meas.amount;
        if (meas.amountMax !== undefined) out.amountMax = meas.amountMax;
        else delete out.amountMax;
        out.unit = mu.id;
      } else if (pu && pu.metric && (pu.kind === 'mass' || pu.kind === 'volume')) {
        // redundant (e.g. "2 EL (30 ml)")
      } else outNotes.push(p);
    } else {
      // imperial in brackets
      if (pu && (pu.kind === 'mass' || pu.kind === 'volume')) continue;
      const conv = toMetric({ amount: meas.amount, ...(meas.amountMax !== undefined ? { amountMax: meas.amountMax } : {}), unit: meas.unit });
      if (conv.amount !== undefined && conv.unit) {
        outNotes.push(formatMeasure({ amount: conv.amount, ...(conv.amountMax !== undefined ? { amountMax: conv.amountMax } : {}), unit: conv.unit, approx: meas.approx }, lang));
      }
    }
  }
  if (tail) outNotes.push(tail);
  outNotes.push(...notes);
  const note = outNotes.filter(Boolean).join(', ');
  if (note) out.note = note;
  if (out.amount === undefined) delete out.amount;
  if (out.amountMax === undefined) delete out.amountMax;
  if (!out.unit) delete out.unit;
  return out;
}

const HEADER_WORDS_IGNORED = /^(?:zutaten|ingredients?|für\s+\d+\s+(?:portionen|personen)|serves?\s+\d+)$/i;

/**
 * Detects a group heading line ("Für den Teig:", "For the sauce:", "Sauce:", "## Teig", "**Dressing**")
 * and returns the group name without colon/markdown. Returns undefined for normal ingredient lines
 * and generic headings like "Zutaten:".
 */
export function isGroupHeader(line: string): string | undefined {
  let t = line.trim();
  if (!t || t.length > 60) return undefined;
  const md = /^(?:#{1,6}\s+|\*\*|__)(.*?)(?:\*\*|__)?$/.exec(t);
  const marked = !!md;
  if (md) t = md[1]!.trim();
  const colon = /:\s*$/.test(t);
  t = t.replace(/[:\s*_]+$/, '').replace(/^[-–•]\s*/, '').trim();
  // "Für den Belag", "For the sauce" are headings even without colon
  const forThe = /^(?:für\s+(?:den|die|das)|for\s+the)\s+\p{L}[\p{L}-]*(?:\s+\p{L}[\p{L}-]*)?$/iu.test(t);
  if (!t || (!marked && !colon && !forThe)) return undefined;
  if (/\d/.test(t) || /,/.test(t) || t.split(/\s+/).length > 6) return undefined;
  if (HEADER_WORDS_IGNORED.test(t)) return undefined;
  return t;
}
