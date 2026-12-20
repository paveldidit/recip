import { useEffect, useRef } from 'react';
import { fitWidth } from '../adapters/images/encode';
import { canvasCodec } from '../adapters/images/process';

/** Reading images from the clipboard on a button tap (async Clipboard API). */
export const canReadClipboard = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function';

/**
 * Why no image came out of `navigator.clipboard.read()`: 'empty' (no image among the types, or a
 * read error other than a refusal), 'denied' (NotAllowedError) or 'heic' (an HEIC photo this browser
 * cannot decode). `types` are the clipboard types that were offered and `errorName` the name of the
 * last error, both only shown on the page so the users can report them (decision 245).
 */
export type ClipboardImageError = { error: 'empty' | 'denied' | 'heic'; types: string[]; errorName?: string };
export type ClipboardImageResult = { files: File[] } | ClipboardImageError;

export interface ClipboardReadDeps {
  read?: () => Promise<ClipboardItems>;
  /** HEIC → JPEG; undefined when the browser cannot decode it. */
  convertHeic?: (blob: Blob) => Promise<Blob | undefined>;
}

const HEIC = /^image\/hei[cf]/;
const ext = (type: string) => (type.split('/')[1]?.split(/[;+]/)[0] || 'png').replace('jpeg', 'jpg');
const errName = (e: unknown) => (e instanceof Error || (typeof e === 'object' && e && 'name' in e) ? String((e as Error).name) : 'Error');

function toFile(blob: Blob, type: string, i: number): File {
  const now = Date.now();
  return new File([blob], `clipboard-${now}-${i}.${ext(type)}`, { type, lastModified: now });
}

/** Image type from the first bytes (for blobs without a usable MIME type). */
export function sniffImageType(b: Uint8Array): string | undefined {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  const ascii = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (ascii(0, 4) === 'GIF8') return 'image/gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp';
  if (ascii(4, 4) === 'ftyp' && /^(hei[cxsm]|hev[cx]|mif1|msf1)$/.test(ascii(8, 4))) return 'image/heic';
  return undefined;
}

async function head(blob: Blob): Promise<Uint8Array> {
  const part = blob.slice(0, 16);
  if (typeof part.arrayBuffer === 'function') return new Uint8Array(await part.arrayBuffer());
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error ?? new Error('read failed'));
    r.readAsArrayBuffer(part);
  });
}

/** The image type of a clipboard entry: declared type, blob type or the first bytes. */
async function imageType(declared: string, blob: Blob): Promise<string | undefined> {
  if (declared.startsWith('image/')) return declared;
  if (blob.type.startsWith('image/')) return blob.type;
  return sniffImageType(await head(blob));
}

/** Decodes an HEIC photo with the browser (Safari can, most others cannot) and re-encodes it as JPEG. */
async function heicToJpeg(blob: Blob): Promise<Blob | undefined> {
  try {
    const img = await canvasCodec.decode(blob);
    try {
      const { width, height } = fitWidth(img.width, img.height, 2400);
      const out = await canvasCodec.encode(img, width, height, 'image/jpeg', 0.9);
      return out.type === 'image/jpeg' ? out : undefined;
    } finally {
      img.close();
    }
  } catch {
    return undefined;
  }
}

/**
 * Reads the images on the clipboard on a button tap. Every type of every entry is tried, each with its
 * own error handling: image types first, then anything that is not text (an empty or unknown MIME type
 * whose blob turns out to be an image). One image per entry. HEIC is converted to JPEG where possible.
 */
export async function readClipboardImages(deps: ClipboardReadDeps = {}): Promise<ClipboardImageResult> {
  const read = deps.read ?? (() => navigator.clipboard.read());
  const convert = deps.convertHeic ?? heicToJpeg;
  let items: ClipboardItems;
  try {
    items = await read();
  } catch (e) {
    const name = errName(e);
    return { error: name === 'NotAllowedError' ? 'denied' : 'empty', types: [], errorName: name };
  }
  const files: File[] = [];
  const types: string[] = [];
  let errorName: string | undefined;
  let heic = false;
  for (const item of items) {
    const offered = Array.from(item.types ?? []);
    types.push(...offered);
    const rank = (x: string) => (x.startsWith('image/') ? (HEIC.test(x) ? 1 : 0) : 2);
    const candidates = offered.filter((x) => !x.startsWith('text/')).sort((a, b) => rank(a) - rank(b));
    for (const declared of candidates) {
      let blob: Blob;
      let type: string | undefined;
      try {
        blob = await item.getType(declared);
        type = await imageType(declared, blob);
      } catch (e) {
        errorName = errName(e);
        continue;
      }
      if (!type) continue;
      if (HEIC.test(type)) {
        const jpeg = await convert(blob);
        if (!jpeg) {
          heic = true;
          continue;
        }
        blob = jpeg;
        type = 'image/jpeg';
      } else if (blob.type !== type) {
        blob = new Blob([blob], { type });
      }
      files.push(toFile(blob, type, files.length));
      break;
    }
  }
  if (files.length) return { files };
  const unique = [...new Set(types)];
  return { error: heic ? 'heic' : 'empty', types: unique, ...(errorName ? { errorName } : {}) };
}

const IMAGE_NAME = /\.(png|jpe?g|gif|webp|hei[cf])$/i;

/** Images in a paste event (Ctrl+V / long-press "Einfügen"). */
export function imagesFromPaste(e: ClipboardEvent): File[] {
  const data = e.clipboardData;
  if (!data) return [];
  const isImage = (f: File) => f.type.startsWith('image/') || (!f.type && IMAGE_NAME.test(f.name));
  const files = Array.from(data.files).filter(isImage);
  if (files.length) return files;
  return Array.from(data.items)
    .filter((it) => it.kind === 'file' && (it.type.startsWith('image/') || !it.type))
    .map((it) => it.getAsFile())
    .filter((f): f is File => !!f && isImage(f));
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

/** Reading text from the clipboard on a button tap (not offered by every browser, e.g. Firefox). */
export const canReadClipboardText = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function';

export type ClipboardTextResult = { text: string } | { error: 'empty' | 'denied' };

export async function readClipboardText(): Promise<ClipboardTextResult> {
  try {
    const text = await navigator.clipboard.readText();
    return text.trim() ? { text } : { error: 'empty' };
  } catch {
    return { error: 'denied' };
  }
}

/** Copies text; false when the browser does not allow it (the caller then selects the text). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.clipboard?.writeText !== 'function') return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
