// Deep import: pulling the whole shared index into the worker bundle would include large JSON.
import { pageStructureReport } from '../../../../packages/shared/src/domain/page/structure';
import { ImportError } from '../lib/errors';
import { decodeHtml, readLimited, safeFetch } from '../lib/safe-fetch';
import { MAX_HTML_BYTES } from './import';

export type InspectResponse = { ok: true; report: string } | { ok: false; error: string; message?: string };

/**
 * Core of POST /inspect (developer tool, docs/extending/page-structure.md): loads ONE page like
 * /import does (same SSRF guard, no login, no cookies) and returns only its structure report –
 * field names and types, never texts, numbers or URLs of the page. Nothing is stored.
 */
export async function inspectUrl(rawUrl: unknown): Promise<InspectResponse> {
  try {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) throw new ImportError('invalid-url', 'url missing');
    const { response, finalUrl } = await safeFetch(rawUrl, { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' });
    const type = (response.headers.get('content-type') ?? '').toLowerCase();
    if (type && !/html|xml/.test(type)) {
      await response.body?.cancel().catch(() => undefined);
      throw new ImportError('not-html', `unexpected content type ${type.split(';')[0]}`);
    }
    const html = decodeHtml(await readLimited(response, MAX_HTML_BYTES), type);
    return { ok: true, report: pageStructureReport(html, { url: finalUrl.toString(), origin: 'worker (raw HTML as served, before JavaScript)' }) };
  } catch (e) {
    if (e instanceof ImportError) return { ok: false, error: e.code, message: e.message };
    return { ok: false, error: 'fetch-failed', message: 'unexpected error' };
  }
}
