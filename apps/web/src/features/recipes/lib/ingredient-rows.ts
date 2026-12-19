/**
 * The ingredient list of the editor (decision 229): one row per line of the ingredient text. The text
 * (`FormState.ingredientsText`) stays the source of truth; these pure functions read rows from it and
 * change single lines, so parser, validation and `buildDraft` work as before.
 */
import { formatAmount, getUnit, parseIngredientLine, parseNumber, splitCombinedLine, units, type IngredientCatalog, type RecipeIngredient } from '@recip/shared';
import { groupName, isGroupHeader } from './recipe-text';

export type IngredientRow =
  | { kind: 'group'; /** Index of the line in the text. */ line: number; name: string }
  | {
      kind: 'item';
      line: number;
      text: string;
      /** Index of the first parsed ingredient of this line in `parseIngredientText(text)`. */
      first: number;
      /** Number of ingredients the line yields ("Salz und Pfeffer" → 2). */
      count: number;
    };

const splitLines = (text: string) => text.split(/\r?\n/);

/** Rows of the ingredient text; empty lines are skipped (like `parseIngredientText`). */
export function ingredientRows(text: string, catalog: IngredientCatalog): IngredientRow[] {
  const rows: IngredientRow[] = [];
  let next = 0;
  splitLines(text).forEach((raw, line) => {
    const l = raw.trim();
    if (!l) return;
    if (isGroupHeader(l)) {
      rows.push({ kind: 'group', line, name: groupName(l) });
      return;
    }
    const count = splitCombinedLine(l, catalog).length;
    rows.push({ kind: 'item', line, text: l, first: next, count });
    next += count;
  });
  return rows;
}

/** Replaces one line of the text. */
export function replaceLine(text: string, line: number, value: string): string {
  const lines = splitLines(text);
  if (line < 0 || line >= lines.length) return text;
  lines[line] = value;
  return lines.join('\n');
}

/** Removes one line; `removed` is its text (for "Rückgängig"). */
export function removeLine(text: string, line: number): { text: string; removed: string } {
  const lines = splitLines(text);
  if (line < 0 || line >= lines.length) return { text, removed: '' };
  const [removed] = lines.splice(line, 1);
  return { text: lines.join('\n'), removed: removed ?? '' };
}

/** Puts a line back at `line` (after `removeLine`); past the end it is appended. */
export function insertLine(text: string, line: number, value: string): string {
  if (!text) return value;
  const lines = splitLines(text);
  lines.splice(Math.min(Math.max(line, 0), lines.length), 0, value);
  return lines.join('\n');
}

/** Appends a line at the end (trailing empty lines go away). */
export function appendLine(text: string, value: string): string {
  const kept = text.replace(/(\r?\n\s*)+$/, '');
  return kept.trim() ? `${kept}\n${value}` : value;
}

/**
 * Swaps a line with the next non-empty line above (`-1`) or below (`1`). Moving an ingredient past a
 * group header moves it into that group. Returns the text unchanged at the start or end.
 */
export function moveLine(text: string, line: number, dir: -1 | 1): { text: string; line: number } {
  const lines = splitLines(text);
  let other = line + dir;
  while (other >= 0 && other < lines.length && !lines[other]!.trim()) other += dir;
  if (line < 0 || line >= lines.length || other < 0 || other >= lines.length) return { text, line };
  [lines[line], lines[other]] = [lines[other]!, lines[line]!];
  return { text: lines.join('\n'), line: other };
}

/** The editable parts of one ingredient line, as text fields. */
export interface IngredientFields {
  /** "200", "1 ½", "2–3" – empty without amount. */
  amount: string;
  /** Unit id from config `units` ("g", "EL") or free text ("kleine Dose"). */
  unit: string;
  name: string;
  note: string;
  optional: boolean;
}

export const emptyFields: IngredientFields = { amount: '', unit: '', name: '', note: '', optional: false };

/** Units offered in the editor (metric ones; imperial units are converted on import). */
export const editorUnits = units.filter((u) => u.metric);

/** True when `unit` is one of `editorUnits` (otherwise it is free text). */
export const isListedUnit = (unit: string): boolean => editorUnits.some((u) => u.id === unit);

/** "1 ½", "0,25", "1500" – an amount the parser reads back (no thousands separator). */
function amountText(value: number, unit: string | undefined): string {
  return value >= 1000 ? String(Math.round(value * 100) / 100).replace('.', ',') : formatAmount(value, unit);
}

/** Splits a line into fields (for the sheet of one ingredient). */
export function lineToFields(line: string, language?: 'de' | 'en'): IngredientFields {
  const p = parseIngredientLine(line, language ? { language } : {});
  let amount = '';
  if (p.amount !== undefined) {
    amount = amountText(p.amount, p.unit);
    if (p.amountMax !== undefined) amount += `–${amountText(p.amountMax, p.unit)}`;
  }
  const unit = p.unit ? (isListedUnit(p.unit) ? p.unit : (getUnit(p.unit)?.label.one ?? p.unit)) : '';
  return { amount, unit, name: p.name.trim(), note: p.note?.trim() ?? '', optional: !!p.optional };
}

/** Largest number in an amount text ("2–3" → 3), for singular or plural of the unit. */
function largestAmount(amount: string): number | undefined {
  const nums = amount
    .split(/\s*[-–—]\s*/)
    .map((x) => parseNumber(x))
    .filter((n): n is number => n !== undefined);
  return nums.length ? Math.max(...nums) : undefined;
}

/**
 * Builds the line from fields: "250 g Champignons, geviertelt (optional)". A listed unit is written
 * with its label ("2 Prisen Salz"); free text is written as given.
 */
export function fieldsToLine(f: IngredientFields): string {
  const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
  const amount = squash(f.amount);
  const u = isListedUnit(f.unit) ? getUnit(f.unit) : undefined;
  const many = (largestAmount(amount) ?? 1) > 1;
  const unit = u ? (many ? u.label.many : u.label.one) : squash(f.unit);
  const head = [amount, unit, squash(f.name)].filter(Boolean).join(' ');
  const note = squash(f.note);
  return `${head}${note ? `, ${note}` : ''}${f.optional ? ' (optional)' : ''}`;
}

/** True when two field sets describe the same line (opening and closing the sheet changes nothing). */
export function sameFields(a: IngredientFields, b: IngredientFields): boolean {
  return fieldsToLine(a) === fieldsToLine(b);
}

/** Header line for a group name: "Für den Teig" → "Für den Teig:". */
export function groupHeaderLine(name: string): string {
  return `${groupName(name.replace(/\s+/g, ' ').trim())}:`;
}

/**
 * Assignments chosen by hand in this editor session (`raw` of the line → catalog id) win over the
 * catalog and over the stored version (decision 230).
 */
export function applyManualMatches(ings: RecipeIngredient[], manual: ReadonlyMap<string, string>): RecipeIngredient[] {
  if (manual.size === 0) return ings;
  return ings.map((i) => {
    const id = manual.get(i.raw);
    return id ? { ...i, ingredientId: id, ingredientIdManual: true } : i;
  });
}

/**
 * Id of the catalog ingredient whose name or synonym is exactly `name`. A synonym learned for such a
 * name would not change the match, so the assignment then holds only for this recipe (decision 230).
 */
export function exactCatalogId(name: string, catalog: IngredientCatalog): string | undefined {
  const m = name.trim() ? catalog.match(name) : undefined;
  return m && m.score === 1 ? m.ingredient.id : undefined;
}
