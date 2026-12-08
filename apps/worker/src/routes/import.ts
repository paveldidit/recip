import type { ImportResponse } from '@recip/shared';
import { runExtractors } from '../extractors';
import { ImportError } from '../lib/errors';
import { decodeHtml, readLimited, safeFetch } from '../lib/safe-fetch';

export const MAX_HTML_BYTES = 5 * 1024 * 1024;

/** Core of POST /import: fetch (SSRF-safe) + extract. Never throws, always returns an ImportResponse. */
export async function importUrl(rawUrl: unknown): Promise<ImportResponse> {
  try {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) throw new ImportError('invalid-url', 'url missing');
    const { response, finalUrl } = await safeFetch(rawUrl, {
      accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
    });
    const type = (response.headers.get('content-type') ?? '').toLowerCase();
    if (type && !/html|xml/.test(type)) {
      await response.body?.cancel().catch(() => undefined);
      throw new ImportError('not-html', `unexpected content type ${type.split(';')[0]}`);
    }
    const html = decodeHtml(await readLimited(response, MAX_HTML_BYTES), type);
    const recipe = await runExtractors(html, finalUrl);
    return { ok: true, recipe };
  } catch (e) {
    if (e instanceof ImportError) {
      return {
        ok: false,
        error: e.code,
        message: e.message,
        ...(e.redirect ? { redirect: e.redirect } : {}),
      };
    }
    return { ok: false, error: 'fetch-failed', message: 'unexpected error' };
  }
}
