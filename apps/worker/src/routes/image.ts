import { ImportError } from '../lib/errors';
import { readLimited, safeFetch } from '../lib/safe-fetch';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** GET /image?url=… – proxies an image (CORS for the app). Only `image/*` (no SVG), max 10 MB. */
export async function imageProxy(rawUrl: string | null): Promise<Response> {
  if (!rawUrl) throw new ImportError('invalid-url', 'url missing');
  const { response } = await safeFetch(rawUrl, { accept: 'image/avif,image/webp,image/*;q=0.8' });
  const type = (response.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (!type.startsWith('image/') || type === 'image/svg+xml') {
    await response.body?.cancel().catch(() => undefined);
    throw new ImportError('unsupported-source', 'not an image');
  }
  const bytes = await readLimited(response, MAX_IMAGE_BYTES);
  return new Response(bytes, {
    headers: {
      'content-type': type,
      'cache-control': 'private, max-age=86400',
      'x-content-type-options': 'nosniff',
    },
  });
}
