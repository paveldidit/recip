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

/** "gerade eben", "vor 5 Min.", "vor 2 Std.", older than a day "am 10.12.2026". */
export function formatAgo(iso: string, now: number = Date.now()): string {
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(min) || min < 1) return t.sync.ago.justNow;
  if (min < 60) return fmt(t.sync.ago.minutes, { n: min });
  if (min < 24 * 60) return fmt(t.sync.ago.hours, { n: Math.floor(min / 60) });
  return fmt(t.sync.ago.date, { date: new Date(iso).toLocaleDateString('de-DE') });
}

/** "25 Min." / "1 Std. 10 Min." */
export function formatMinutes(min: number): string {
  if (min < 60) return fmt(t.common.minutesShort, { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? fmt(t.common.hoursShort, { h, m }) : `${h} Std.`;
}
