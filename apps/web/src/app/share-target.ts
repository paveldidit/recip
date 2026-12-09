import { extractUrls } from '@recip/shared';

/**
 * Android "Teilen → reciP" ends up at `<base>?share-target=1&share-url=..&share-text=..`
 * (the service worker turns the POST into this, see public/share-target-sw.js).
 * Shared images are announced with `share-files=<n>` and go to the screenshot import.
 * We read it once, clean the address bar and route to the matching import.
 */
export function consumeShareTarget(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('share-target')) return undefined;
  const candidates = [params.get('share-url'), params.get('share-text'), params.get('share-title')].filter(Boolean).join(' ');
  const url = extractUrls(candidates)[0];
  const files = Number(params.get('share-files') ?? 0);
  window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  if (files > 0) return '/import/screenshot?shared=1';
  return url ? `/import/url?url=${encodeURIComponent(url)}` : '/import';
}
