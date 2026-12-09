import { de } from './de';

/** Current UI texts (German only for now). */
export const t = de;

/** Replaces {name} placeholders. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/** Picks the singular/plural variant and fills {n}. */
export function plural(forms: { one: string; many: string }, n: number, vars: Record<string, string | number> = {}): string {
  return fmt(n === 1 ? forms.one : forms.many, { n, ...vars });
}

/** "25 Min." / "1 Std. 10 Min." */
export function formatMinutes(min: number): string {
  if (min < 60) return fmt(t.common.minutesShort, { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? fmt(t.common.hoursShort, { h, m }) : `${h} Std.`;
}
