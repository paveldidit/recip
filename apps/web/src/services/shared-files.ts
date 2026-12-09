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
