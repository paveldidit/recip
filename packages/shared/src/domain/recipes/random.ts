export interface RandomCandidate {
  id: string;
  lastCookedAt?: string;
}

/**
 * Picks a random recipe, never the same as `excludeId` (unless it is the only one).
 * With `preferLongNotCooked`, recipes not cooked for a long time get a higher weight.
 */
export function pickRandom<T extends RandomCandidate>(
  items: T[],
  opts: { excludeId?: string; preferLongNotCooked?: boolean; now?: Date; random?: () => number } = {},
): T | undefined {
  const rnd = opts.random ?? Math.random;
  const pool = items.length > 1 ? items.filter((i) => i.id !== opts.excludeId) : items;
  if (pool.length === 0) return undefined;
  const now = (opts.now ?? new Date()).getTime();
  const weights = pool.map((i) => {
    if (!opts.preferLongNotCooked) return 1;
    if (!i.lastCookedAt) return 2;
    const days = (now - Date.parse(i.lastCookedAt)) / 86_400_000;
    return 1 + Math.min(1, Math.max(0, days) / 60);
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rnd() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]!;
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}
