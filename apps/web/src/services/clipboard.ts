import { useEffect, useRef } from 'react';

/** Reading images from the clipboard on a button tap (async Clipboard API). */
export const canReadClipboard = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function';

export type ClipboardImageResult = { files: File[] } | { error: 'empty' | 'denied' };

const ext = (type: string) => (type.split('/')[1] ?? 'png').replace('jpeg', 'jpg');

function toFile(blob: Blob, type: string, i: number): File {
  const now = Date.now();
  return new File([blob], `clipboard-${now}-${i}.${ext(type)}`, { type, lastModified: now });
}

export async function readClipboardImages(): Promise<ClipboardImageResult> {
  try {
    const items = await navigator.clipboard.read();
    const files: File[] = [];
    for (const item of items) {
      const type = item.types.find((x) => x.startsWith('image/'));
      if (type) files.push(toFile(await item.getType(type), type, files.length));
    }
    return files.length ? { files } : { error: 'empty' };
  } catch (e) {
    return { error: (e as Error).name === 'NotAllowedError' ? 'denied' : 'empty' };
  }
}

/** Images in a paste event (Ctrl+V / long-press "Einfügen"). */
export function imagesFromPaste(e: ClipboardEvent): File[] {
  const data = e.clipboardData;
  if (!data) return [];
  const files = Array.from(data.files).filter((f) => f.type.startsWith('image/'));
  if (files.length) return files;
  return Array.from(data.items)
    .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
    .map((it) => it.getAsFile())
    .filter((f): f is File => !!f);
}

/** Calls `onImages` when images are pasted anywhere on the page. Text pastes are left alone. */
export function usePastedImages(onImages: (files: File[]) => void, enabled = true): void {
  const cb = useRef(onImages);
  useEffect(() => {
    cb.current = onImages;
  });
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: ClipboardEvent) => {
      const files = imagesFromPaste(e);
      if (!files.length) return;
      e.preventDefault();
      cb.current(files);
    };
    window.addEventListener('paste', handler);
    return () => window.removeEventListener('paste', handler);
  }, [enabled]);
}
