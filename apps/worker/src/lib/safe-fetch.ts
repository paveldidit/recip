import { checkUrl } from './ssrf';
import { ImportError } from './errors';

export const MAX_REDIRECTS = 5;
export const TIMEOUT_MS = 10_000;
export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

export interface SafeFetchOptions {
  accept: string;
  timeoutMs?: number;
}

export interface SafeFetchResult {
  response: Response;
  finalUrl: URL;
}

/**
 * Fetches a URL, validating the start URL and EVERY redirect hop against the
 * SSRF guard. Redirects are followed manually (max 5).
 */
export async function safeFetch(rawUrl: string | URL, opts: SafeFetchOptions): Promise<SafeFetchResult> {
  let current: string | URL = rawUrl;
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = checkUrl(current);
    if (!check.ok) throw new ImportError(check.error, check.message);
    let res: Response;
    try {
      res = await fetch(check.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: timeout,
        headers: {
          'user-agent': USER_AGENT,
          accept: opts.accept,
          'accept-language': 'de,en;q=0.8',
        },
      });
    } catch {
      throw new ImportError('fetch-failed', 'request failed or timed out');
    }
    if (res.status >= 300 && res.status < 400 && res.headers.has('location')) {
      await res.body?.cancel().catch(() => undefined);
      try {
        current = new URL(res.headers.get('location')!, check.url);
      } catch {
        throw new ImportError('fetch-failed', 'invalid redirect');
      }
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      throw new ImportError('fetch-failed', `HTTP ${res.status}`);
    }
    return { response: res, finalUrl: check.url };
  }
  throw new ImportError('fetch-failed', 'too many redirects');
}

/** Reads a response body, aborting as soon as `maxBytes` is exceeded. */
export async function readLimited(res: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(res.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > maxBytes) {
    await res.body?.cancel().catch(() => undefined);
    throw new ImportError('fetch-failed', 'response too large');
  }
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ImportError('fetch-failed', 'response too large');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

/** Decodes bytes using the charset from the header or a <meta> tag (default UTF-8). */
export function decodeHtml(bytes: Uint8Array, contentType: string): string {
  let charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  if (!charset) {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
    charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  }
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}
