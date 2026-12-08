export interface TimerMatch {
  /** Character range in the step text. */
  start: number;
  end: number;
  text: string;
  /** Duration in seconds (lower bound for ranges). */
  seconds: number;
  secondsMax?: number;
}

const WORD_NUMBERS: Record<string, number> = {
  ein: 1, eine: 1, einer: 1, einen: 1, one: 1, a: 1, an: 1, zwei: 2, two: 2, drei: 3, three: 3, vier: 4, four: 4, fünf: 5, fuenf: 5, five: 5,
  sechs: 6, six: 6, sieben: 7, seven: 7, acht: 8, eight: 8, neun: 9, nine: 9, zehn: 10, ten: 10, zwölf: 12, twelve: 12, fünfzehn: 15, fifteen: 15,
  zwanzig: 20, twenty: 20, dreißig: 30, dreissig: 30, thirty: 30,
};
const NUM_WORDS = Object.keys(WORD_NUMBERS).join('|');
const NUM = String.raw`(?:\d+\s+\d+/\d+|\d+/\d+|\d*\s*[½¼¾]|\d+(?:[.,]\d+)?|${NUM_WORDS})`;
const UNIT = String.raw`(sekunden?|sek\.?|seconds?|secs?|minuten?|min\.?|mins?|minutes?|minute|stunden?|std\.?|hours?|hrs?|hr|h)`;
const APPROX = String.raw`(?:(?:ca\.?|circa|etwa|ungefähr|about|approximately|approx\.?|around|mindestens|at least)\s+)?`;
const RANGE = String.raw`(?:\s*(?:-|–|—|bis|to|or|oder)\s*(${NUM}))?`;

const MAIN = new RegExp(String.raw`(?<![\w.,/])${APPROX}(${NUM})${RANGE}\s*${UNIT}(?![\wäöüÄÖÜß])`, 'giu');
const HALF_HOUR = new RegExp(
  String.raw`(?<![\w])${APPROX}(?:(?:eine?|a|one)\s+)?(?:halbe[rn]?\s+stunde|half(?:\s+an)?[\s-]+hour|halbe[rn]?\s+minute|half\s+a\s+minute|viertelstunde|dreiviertelstunde|dreiviertel\s+stunde|anderthalb\s+stunden?|eineinhalb\s+stunden?|an\s+hour\s+and\s+a\s+half|one\s+and\s+a\s+half\s+hours?)(?![\wäöüÄÖÜß])`,
  'giu',
);

function toNumber(token: string): number {
  const t = token.trim().toLowerCase();
  if (WORD_NUMBERS[t] !== undefined) return WORD_NUMBERS[t]!;
  const frac: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
  let m = /^(\d+)?\s*([½¼¾])$/.exec(t);
  if (m) return Number(m[1] ?? 0) + frac[m[2]!]!;
  m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) / Number(m[2]);
  return Number(t.replace(',', '.'));
}

function unitSeconds(u: string): number {
  const x = u.toLowerCase().replace(/\.$/, '');
  if (/^(sek|sec|second)/.test(x)) return 1;
  if (/^(min)/.test(x)) return 60;
  return 3600;
}

function specialSeconds(text: string): number {
  const t = text.toLowerCase();
  if (/dreiviertel/.test(t)) return 2700;
  if (/viertelstunde/.test(t)) return 900;
  if (/anderthalb|eineinhalb|and a half/.test(t)) return 5400;
  if (/minute/.test(t)) return 30;
  return 1800;
}

/**
 * Detects durations in a step ("10 Minuten köcheln", "1–2 Std.", "eine halbe Stunde", "for 15 minutes").
 * Adjacent hour + minute (+ second) parts are merged into one timer ("1 hour 20 minutes", "1 Std. 30 Min.").
 */
export function detectTimers(text: string): TimerMatch[] {
  const found: (TimerMatch & { unitSec: number; special: boolean })[] = [];
  const halves = [...text.matchAll(HALF_HOUR)];
  for (const m of text.matchAll(MAIN)) {
    if (halves.some((h) => h.index < m.index + m[0].length && h.index + h[0].length > m.index)) continue;
    const n = toNumber(m[1]!);
    const unit = unitSeconds(m[3]!);
    if (!(n > 0)) continue;
    // a lone "h"/"a" style ambiguity: single letter units need a digit amount
    if (/^h$/i.test(m[3]!) && !/^\d/.test(m[1]!)) continue;
    const t: TimerMatch & { unitSec: number; special: boolean } = {
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
      seconds: Math.round(n * unit),
      unitSec: unit,
      special: false,
    };
    if (m[2]) {
      const max = toNumber(m[2]);
      if (max > 0) t.secondsMax = Math.round(max * unit);
    }
    found.push(t);
  }
  for (const m of halves) {
    const start = m.index;
    const end = start + m[0].length;
    found.push({ start, end, text: m[0], seconds: specialSeconds(m[0]), unitSec: 3600, special: true });
  }
  found.sort((a, b) => a.start - b.start);

  const merged: TimerMatch[] = [];
  for (let i = 0; i < found.length; i++) {
    let cur = found[i]!;
    let unitSec = cur.unitSec;
    while (i + 1 < found.length) {
      const next = found[i + 1]!;
      const gap = text.slice(cur.end, next.start);
      const canJoin =
        /^\s*(?:,|und|and|&)?\s*$/i.test(gap) &&
        unitSec > next.unitSec &&
        cur.secondsMax === undefined &&
        next.secondsMax === undefined &&
        !next.special &&
        (cur.special ? cur.seconds : cur.seconds) > 0;
      if (!canJoin) break;
      cur = { ...cur, end: next.end, text: text.slice(cur.start, next.end), seconds: cur.seconds + next.seconds, unitSec: next.unitSec };
      unitSec = next.unitSec;
      i++;
    }
    const { unitSec: _u, special: _s, ...clean } = cur;
    void _u;
    void _s;
    merged.push(clean);
  }
  return merged;
}
