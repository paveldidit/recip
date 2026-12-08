import type { Env } from '../env';

/**
 * `/ai/*` – prepared for later (see docs/extending/enable-ai.md). The provider key
 * must only ever live as worker secret `AI_API_KEY`, never in the repo or the client.
 * To add a route: handle `url.pathname` here and return JSON.
 */
export async function handleAi(_req: Request, _env: Env, _url: URL): Promise<Response> {
  return Response.json({ ok: false, error: 'ai-not-configured' }, { status: 501 });
}
