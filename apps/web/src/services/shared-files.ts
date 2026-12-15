/**
 * Text shared to reciP that holds an AI-chat recipe (decision 225). Parked by the share target for the
 * chat import page, which takes it once. In memory only: the share opens the page right away.
 */
let sharedText: string | undefined;

export function parkSharedText(text: string): void {
  sharedText = text;
}

export function takeSharedText(): string | undefined {
  const text = sharedText;
  sharedText = undefined;
  return text;
}

/** Images shared to reciP from another app (Android). Parked by public/share-target-sw.js. */
const SHARE_CACHE = 'recip-shared-files';

/** Returns the shared images in their original order and removes them from the cache. */
export async function takeSharedFiles(): Promise<File[]> {
  if (typeof caches === 'undefined') return [];
  const cache = await caches.open(SHARE_CACHE);
  const keys = await cache.keys();
  const index = (r: Request) => Number(r.url.split('/').pop());
  const files: File[] = [];
  for (const req of [...keys].sort((a, b) => index(a) - index(b))) {
    const res = await cache.match(req);
    if (!res) continue;
    const blob = await res.blob();
    const name = decodeURIComponent(res.headers.get('x-file-name') ?? `bild-${files.length + 1}`);
    files.push(new File([blob], name, { type: blob.type || res.headers.get('content-type') || 'image/png', lastModified: Date.now() }));
  }
  await caches.delete(SHARE_CACHE);
  return files;
}
