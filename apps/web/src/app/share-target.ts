import { containsRecipeJson, extractUrls, textOutsideJson } from '@recip/shared';
import { parkSharedText } from '../services/shared-files';

/**
 * Android "Teilen → reciP" ends up at `<base>?share-target=1&share-url=..&share-text=..`
 * (the service worker turns the POST into this, see public/share-target-sw.js).
 * Shared images are announced with `share-files=<n>` and go to the screenshot import.
 * We read it once, clean the address bar and route to the matching import.
 */
export function consumeShareTarget(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('share-target')) return undefined;
  window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  return shareRoute({
    url: params.get('share-url') ?? undefined,
    text: params.get('share-text') ?? undefined,
    title: params.get('share-title') ?? undefined,
    files: Number(params.get('share-files') ?? 0),
  });
}

/**
 * Where shared content goes. Text with a recipe in JSON (AI chat) and no link next to it opens the
 * chat import with the text, a shared image becomes its recipe photo (decisions 224, 225). Otherwise
 * images go to the screenshot import and a link to the link import, as before.
 */
export function shareRoute(share: { url?: string; text?: string; title?: string; files: number }): string {
  const text = share.text ?? '';
  const json = !!text && containsRecipeJson(text);
  // links inside the JSON ("@context": "https://schema.org") are no recipe link
  const candidates = [share.url, json ? textOutsideJson(text) : text, share.title].filter(Boolean).join(' ');
  const url = extractUrls(candidates)[0];
  if (json && !url) {
    parkSharedText(text);
    return share.files > 0 ? '/import/chat?shared=1&photo=1' : '/import/chat?shared=1';
  }
  if (share.files > 0) return '/import/screenshot?shared=1';
  return url ? `/import/url?url=${encodeURIComponent(url)}` : '/import';
}
