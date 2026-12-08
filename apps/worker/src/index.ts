import type { Env } from './env';

/** Placeholder – implemented by the worker work stream. */
export default {
  async fetch(_req: Request, _env: Env): Promise<Response> {
    return new Response('reciP import worker', { status: 200 });
  },
} satisfies ExportedHandler<Env>;
