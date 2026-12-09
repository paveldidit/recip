/*
 * Android "Teilen → reciP" (Web Share Target, POST with files).
 * Loaded into the generated service worker via workbox `importScripts`.
 * Shared images are parked in Cache Storage and picked up by the screenshot import;
 * shared links/text are forwarded as query parameters like before.
 */
const SHARE_CACHE = 'recip-shared-files';
const SHARE_PATH = 'share-target';

self.addEventListener('fetch', (event) => {
  const scope = new URL(self.registration.scope);
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.origin !== scope.origin || url.pathname !== scope.pathname + SHARE_PATH) return;
  event.respondWith(handleShare(event.request, scope));
});

async function handleShare(request, scope) {
  const target = new URL(scope.href);
  target.searchParams.set('share-target', '1');
  try {
    const form = await request.formData();
    for (const key of ['title', 'text', 'url']) {
      const value = form.get(key);
      if (typeof value === 'string' && value) target.searchParams.set(`share-${key}`, value);
    }
    const files = form.getAll('images').filter((f) => typeof f !== 'string' && f.type.startsWith('image/'));
    if (files.length) {
      await caches.delete(SHARE_CACHE);
      const cache = await caches.open(SHARE_CACHE);
      await Promise.all(
        files.map((file, i) =>
          cache.put(
            new Request(`${scope.href}__shared/${i}`),
            new Response(file, { headers: { 'content-type': file.type, 'x-file-name': encodeURIComponent(file.name || `bild-${i + 1}`) } }),
          ),
        ),
      );
      target.searchParams.set('share-files', String(files.length));
    }
  } catch {
    // fall through: open the app without shared content
  }
  return Response.redirect(target.href, 303);
}
