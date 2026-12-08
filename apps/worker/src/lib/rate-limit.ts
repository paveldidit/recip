import type { Env } from '../env';

const LIMIT = 30;
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/** Small in-memory fallback (dev/tests, or when the binding is missing). */
export function memoryLimit(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return true;
}

export function resetMemoryLimiter(): void {
  hits.clear();
}

async function keyHash(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Returns true when the request may proceed. Keyed by key hash + client IP. */
export async function allowRequest(req: Request, env: Env): Promise<boolean> {
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  const key = `${await keyHash(req.headers.get('x-recip-key') ?? '')}:${ip}`;
  if (env.RATE_LIMITER) {
    try {
      return (await env.RATE_LIMITER.limit({ key })).success;
    } catch {
      /* fall through to the in-memory limiter */
    }
  }
  return memoryLimit(key);
}
