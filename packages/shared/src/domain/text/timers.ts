export interface TimerMatch {
  /** Character range in the step text. */
  start: number;
  end: number;
  text: string;
  /** Duration in seconds (lower bound for ranges). */
  seconds: number;
  secondsMax?: number;
}

const UNIT_SECONDS: [RegExp, number][] = [
  [/^(sek(unden?)?|sec(onds?)?|s)$/i, 1],
  [/^(min(uten?|s|\.)?|minutes?)$/i, 60],
  [/^(std\.?|stunden?|h|hrs?|hours?)$/i, 3600],
];

/**
 * Detects durations in a step ("10 Minuten köcheln", "1–2 Std.", "for 15 minutes").
 * Baseline implementation; signature frozen.
 */
export function detectTimers(text: string): TimerMatch[] {
  const re =
    /(\d+(?:[.,]\d+)?|½|eine[rn]?|an|a|one)(?:\s*(?:-|–|bis|to)\s*(\d+(?:[.,]\d+)?))?\s*(sekunden?|sek\.?|seconds?|secs?|minuten?|min\.?|mins?|minutes?|stunden?|std\.?|hours?|hrs?)\b/gi;
  const out: TimerMatch[] = [];
  for (const m of text.matchAll(re)) {
    const unit = UNIT_SECONDS.find(([r]) => r.test(m[3]!.replace(/\.$/, '')))?.[1] ?? 60;
    const word = m[1]!.toLowerCase();
    const n = word === '½' ? 0.5 : /^\d/.test(word) ? Number(word.replace(',', '.')) : 1;
    const t: TimerMatch = { start: m.index, end: m.index + m[0].length, text: m[0], seconds: Math.round(n * unit) };
    if (m[2]) t.secondsMax = Math.round(Number(m[2].replace(',', '.')) * unit);
    if (t.seconds > 0) out.push(t);
  }
  return out;
}
