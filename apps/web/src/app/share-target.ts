import { extractUrls } from '@recip/shared';

/**
 * Android "Teilen → reciP" opens `<base>?share-target=1&share-url=..&share-text=..`.
 * We read it once, clean the address bar and route to the URL import.
 */
export function consumeShareTarget(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('share-target')) return undefined;
  const candidates = [params.get('share-url'), params.get('share-text'), params.get('share-title')].filter(Boolean).join(' ');
  const url = extractUrls(candidates)[0];
  window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  return url ? `/import/url?url=${encodeURIComponent(url)}` : '/import';
}
