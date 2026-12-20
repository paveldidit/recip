import { describe, expect, it, vi } from 'vitest';
import { readClipboardImages, sniffImageType } from './clipboard';

/** Reading images from the clipboard (decision 245): every type, own error handling, diagnosis. */

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const HEIC = new Uint8Array([0, 0, 0, 0x18, ...'ftypheic'.split('').map((c) => c.charCodeAt(0))]);

type Entry = Blob | Error | DOMException;

/** A ClipboardItem stand-in: `getType` throws for Error entries. */
function item(entries: Record<string, Entry>): ClipboardItem {
  return {
    types: Object.keys(entries),
    presentationStyle: 'unspecified',
    getType: vi.fn(async (type: string) => {
      const e = entries[type];
      if (!e) throw new DOMException('no such type', 'NotFoundError');
      if (!(e instanceof Blob)) throw e;
      return e;
    }),
  } as unknown as ClipboardItem;
}

const read = (...items: ClipboardItem[]) => () => Promise.resolve(items);
const domError = (name: string) => new DOMException('x', name);

describe('readClipboardImages', () => {
  it('reads an image/png entry', async () => {
    const r = await readClipboardImages({ read: read(item({ 'image/png': new Blob([PNG], { type: 'image/png' }) })) });
    expect('files' in r && r.files.map((f) => [f.type, f.name.endsWith('.png')])).toEqual([['image/png', true]]);
  });

  it('reads an image/jpeg entry next to text/plain, skipping the text', async () => {
    const text = vi.fn();
    const it = item({ 'text/plain': new Blob(['hello']), 'image/jpeg': new Blob([JPEG], { type: 'image/jpeg' }) });
    it.getType = vi.fn(async (t: string) => {
      if (t === 'text/plain') text();
      return new Blob([JPEG], { type: 'image/jpeg' });
    });
    const r = await readClipboardImages({ read: read(it) });
    expect('files' in r && r.files[0]?.type).toBe('image/jpeg');
    expect('files' in r && r.files[0]?.name.endsWith('.jpg')).toBe(true);
    expect(text).not.toHaveBeenCalled();
  });

  it('only text/plain: empty, with the types found', async () => {
    const r = await readClipboardImages({ read: read(item({ 'text/plain': new Blob(['hi'], { type: 'text/plain' }) })) });
    expect(r).toEqual({ error: 'empty', types: ['text/plain'] });
  });

  it('getType throws for the image type: empty, with the error name', async () => {
    const r = await readClipboardImages({ read: read(item({ 'image/png': domError('DataError') })) });
    expect(r).toEqual({ error: 'empty', types: ['image/png'], errorName: 'DataError' });
  });

  it('a throwing type does not stop the other types of the same entry', async () => {
    const r = await readClipboardImages({
      read: read(item({ 'image/png': domError('DataError'), 'image/jpeg': new Blob([JPEG], { type: 'image/jpeg' }) })),
    });
    expect('files' in r && r.files.length).toBe(1);
  });

  it('NotAllowedError from read(): denied', async () => {
    const r = await readClipboardImages({ read: () => Promise.reject(domError('NotAllowedError')) });
    expect(r).toEqual({ error: 'denied', types: [], errorName: 'NotAllowedError' });
  });

  it('other errors from read(): empty, with the name', async () => {
    const r = await readClipboardImages({ read: () => Promise.reject(new TypeError('nope')) });
    expect(r).toEqual({ error: 'empty', types: [], errorName: 'TypeError' });
  });

  it('empty MIME type whose blob is an image is accepted', async () => {
    const r = await readClipboardImages({ read: read(item({ '': new Blob([PNG], { type: 'image/png' }) })) });
    expect('files' in r && r.files[0]?.type).toBe('image/png');
  });

  it('unknown type and untyped blob: recognised by its first bytes', async () => {
    const r = await readClipboardImages({ read: read(item({ 'public.jpeg': new Blob([JPEG]) })) });
    expect('files' in r && r.files[0]?.type).toBe('image/jpeg');
  });

  it('reads one image per entry, from several entries', async () => {
    const png = () => new Blob([PNG], { type: 'image/png' });
    const r = await readClipboardImages({
      read: read(item({ 'image/png': png(), 'image/webp': png() }), item({ 'image/png': png() })),
    });
    expect('files' in r && r.files.length).toBe(2);
  });

  it('HEIC is converted to JPEG where the browser can decode it', async () => {
    const convertHeic = vi.fn(async () => new Blob([JPEG], { type: 'image/jpeg' }));
    const r = await readClipboardImages({
      read: read(item({ 'image/heic': new Blob([HEIC], { type: 'image/heic' }) })),
      convertHeic,
    });
    expect(convertHeic).toHaveBeenCalledOnce();
    expect('files' in r && r.files[0]?.type).toBe('image/jpeg');
  });

  it('HEIC the browser cannot decode: heic', async () => {
    const r = await readClipboardImages({
      read: read(item({ 'image/heic': new Blob([HEIC], { type: 'image/heic' }) })),
      convertHeic: async () => undefined,
    });
    expect(r).toEqual({ error: 'heic', types: ['image/heic'] });
  });

  it('prefers a ready image type over HEIC in the same entry', async () => {
    const convertHeic = vi.fn(async () => undefined);
    const r = await readClipboardImages({
      read: read(item({ 'image/heic': new Blob([HEIC], { type: 'image/heic' }), 'image/png': new Blob([PNG], { type: 'image/png' }) })),
      convertHeic,
    });
    expect('files' in r && r.files[0]?.type).toBe('image/png');
    expect(convertHeic).not.toHaveBeenCalled();
  });
});

describe('sniffImageType', () => {
  it('knows PNG, JPEG and HEIC, nothing else', () => {
    expect(sniffImageType(PNG)).toBe('image/png');
    expect(sniffImageType(JPEG)).toBe('image/jpeg');
    expect(sniffImageType(HEIC)).toBe('image/heic');
    expect(sniffImageType(new TextEncoder().encode('hello world!'))).toBeUndefined();
  });
});
