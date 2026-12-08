import { allUnitAliases, findUnit } from './units';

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

const FRACTIONS: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125, '⅕': 0.2 };

/** Parses a number token: "1", "1,5", "1.5", "½", "1 ½", "1/2", "1½". */
export function parseNumber(token: string): number | undefined {
  const t = token.trim().replace(',', '.');
  let m = /^(\d+)?\s*([½⅓⅔¼¾⅛⅕])$/.exec(t);
  if (m) return (m[1] ? Number(m[1]) : 0) + FRACTIONS[m[2]!]!;
  m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) / Number(m[2]);
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  return undefined;
}

const NUM = String.raw`(?:\d+\s+\d+/\d+|\d+/\d+|\d*\s*[½⅓⅔¼¾⅛⅕]|\d+(?:[.,]\d+)?)`;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Parses one ingredient line (German or English).
 * NOTE: baseline implementation – the ingredient-domain work stream refines it.
 * Signature is frozen.
 */
export function parseIngredientLine(line: string, _opts: { language?: 'de' | 'en' } = {}): ParsedIngredient {
  const raw = line.trim();
  let rest = raw.replace(/^[-•*·]\s*/, '');
  const out: ParsedIngredient = { raw, name: '' };

  if (/\b(optional|evtl\.?|nach belieben|n\. ?b\.)/i.test(rest)) out.optional = true;

  const range = new RegExp(`^(${NUM})\\s*(?:-|–|bis|to)\\s*(${NUM})\\s*`, 'i').exec(rest);
  const single = new RegExp(`^(${NUM})\\s*`).exec(rest);
  if (range) {
    out.amount = parseNumber(range[1]!);
    out.amountMax = parseNumber(range[2]!);
    rest = rest.slice(range[0].length);
  } else if (single) {
    out.amount = parseNumber(single[1]!);
    rest = rest.slice(single[0].length);
  }

  const unitRe = new RegExp(`^(${allUnitAliases().map(escapeRe).join('|')})(?=\\s|$|[.,)])\\.?\\s*`, 'i');
  const um = unitRe.exec(rest);
  if (um) {
    const u = findUnit(um[1]!);
    if (u) {
      out.unit = u.id;
      rest = rest.slice(um[0].length);
    }
  }

  const notes: string[] = [];
  rest = rest.replace(/\(([^)]*)\)/g, (_, n: string) => {
    notes.push(n.trim());
    return ' ';
  });
  const comma = rest.indexOf(',');
  if (comma >= 0) {
    notes.push(rest.slice(comma + 1).trim());
    rest = rest.slice(0, comma);
  }
  out.name = rest.replace(/\s+/g, ' ').trim();
  const note = notes.filter(Boolean).join(', ');
  if (note) out.note = note;
  if (out.amount === undefined) delete out.amount;
  if (out.amountMax === undefined) delete out.amountMax;
  return out;
}
