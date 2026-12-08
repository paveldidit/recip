/** Constant-time string comparison (length difference is folded into the result). */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export type AuthResult = 'ok' | 'unauthorized' | 'not-configured';

export function checkAuth(req: Request, secret: string | undefined): AuthResult {
  if (!secret) return 'not-configured';
  const given = req.headers.get('x-recip-key') ?? '';
  return given && timingSafeEqual(given, secret) ? 'ok' : 'unauthorized';
}
