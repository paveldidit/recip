import type { ImportErrorCode } from '@recip/shared';
import type { Env } from './env';
import { checkAuth } from './lib/auth';
import { corsHeaders, isOriginAllowed } from './lib/cors';
import { ImportError, STATUS_FOR } from './lib/errors';
import { allowRequest } from './lib/rate-limit';
import { handleAi } from './routes/ai';
import { imageProxy } from './routes/image';
import { importUrl } from './routes/import';
import { inspectUrl } from './routes/inspect';

const MAX_BODY_BYTES = 8 * 1024;

function fail(error: ImportErrorCode, message?: string, status = STATUS_FOR[error]): Response {
  return Response.json({ ok: false, error, ...(message ? { message } : {}) }, { status });
}

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (path === '/health' && req.method === 'GET') return Response.json({ ok: true, service: 'recip-import' });

  const auth = checkAuth(req, env.RECIP_KEY);
  if (auth === 'not-configured') {
    return fail('unauthorized', 'RECIP_KEY is not configured on the worker (wrangler secret put RECIP_KEY)', 503);
  }
  if (auth === 'unauthorized') return fail('unauthorized', 'invalid key');
  if (!(await allowRequest(req, env))) return fail('rate-limited', 'too many requests');

  if (path === '/ai' || path.startsWith('/ai/')) return handleAi(req, env, url);

  try {
    if ((path === '/import' || path === '/inspect') && req.method === 'POST') {
      let body: unknown;
      try {
        const text = await req.text();
        if (text.length > MAX_BODY_BYTES) return fail('invalid-url', 'body too large', 413);
        body = JSON.parse(text);
      } catch {
        return fail('invalid-url', 'invalid JSON body');
      }
      const target = (body as { url?: unknown } | null)?.url;
      if (path === '/inspect') {
        // developer tool: structure of one page, no values (routes/inspect.ts)
        const result = await inspectUrl(target);
        return Response.json(result, { status: result.ok ? 200 : (STATUS_FOR[result.error as ImportErrorCode] ?? 502) });
      }
      const result = await importUrl(target);
      return Response.json(result, { status: result.ok ? 200 : STATUS_FOR[result.error] });
    }
    if (path === '/image' && req.method === 'GET') {
      return await imageProxy(url.searchParams.get('url'));
    }
  } catch (e) {
    if (e instanceof ImportError) return fail(e.code, e.message);
    return fail('fetch-failed', 'unexpected error');
  }
  return Response.json({ ok: false, error: 'not-found' }, { status: 404 });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('origin');
    if (origin && !isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
      return Response.json({ ok: false, error: 'origin-not-allowed' }, { status: 403 });
    }
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: origin ? corsHeaders(origin) : {} });
    }
    let res: Response;
    try {
      res = await route(req, env);
    } catch {
      res = fail('fetch-failed', 'unexpected error', 500);
    }
    const out = new Response(res.body, res);
    if (origin) for (const [k, v] of Object.entries(corsHeaders(origin))) out.headers.set(k, v);
    out.headers.set('x-content-type-options', 'nosniff');
    return out;
  },
} satisfies ExportedHandler<Env>;
