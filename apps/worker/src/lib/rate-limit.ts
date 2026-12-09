import type { Env } from '../env';

const LIMIT = 30;
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/** Small in-memory fallback (dev/tests, or when the binding is missing). */
export function memoryLimit(key: string, now = Date.now(), limit = LIMIT): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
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

async function requestKey(req: Request): Promise<string> {
  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  return `${await keyHash(req.headers.get('x-recip-key') ?? '')}:${ip}`;
}

async function allow(limiter: Env['RATE_LIMITER'], key: string, memLimit: number): Promise<boolean> {
  if (limiter) {
    try {
      return (await limiter.limit({ key })).success;
    } catch {
      /* fall through to the in-memory limiter */
    }
  }
  return memoryLimit(key, Date.now(), memLimit);
}

/** Returns true when the request may proceed. Keyed by key hash + client IP. */
export async function allowRequest(req: Request, env: Env): Promise<boolean> {
  return allow(env.RATE_LIMITER, await requestKey(req), LIMIT);
}

/** Stricter limit for /ai/* (each call costs money): 10 per minute. */
export const AI_LIMIT = 10;
export async function allowAiRequest(req: Request, env: Env): Promise<boolean> {
  return allow(env.AI_RATE_LIMITER, `ai:${await requestKey(req)}`, AI_LIMIT);
}
