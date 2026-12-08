import { Blob as NodeBlob } from 'node:buffer';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecipDb } from '../../src/data/db';
import { blobBytes, encodeWithinBudget, fitWidth, LARGE, THUMB } from '../../src/adapters/images/encode';
import { processImage, resetWebpDetection, type DecodedImage, type ImageCodec } from '../../src/adapters/images/process';
import { DexieImageStore } from '../../src/adapters/images/store';
import { ImageSyncQueue } from '../../src/adapters/images/queue';
import { ImageLayer } from '../../src/adapters/images/layer';
import { MockRemote, MockSyncAdapter } from '../../src/adapters/sync/mock';

// jsdom's Blob can't be stored in (fake-)IndexedDB and has no arrayBuffer(); Node's can.
globalThis.Blob = NodeBlob as unknown as typeof Blob;

/** Fake "file size model": bytes ≈ pixels × quality × bytesPerPixel. */
function fakeCodec(opts: { bpp?: number; webp?: boolean } = {}) {
  const bpp = opts.bpp ?? 0.5;
  const encodes: { w: number; h: number; mime: string; q: number }[] = [];
  const codec: ImageCodec<DecodedImage> = {
    async decode(blob) {
      const { w, h } = JSON.parse(new TextDecoder().decode(await blobBytes(blob))) as { w: number; h: number };
      return { width: w, height: h, close: () => undefined };
    },
    async encode(_img, w, h, mime, q) {
      encodes.push({ w, h, mime, q });
      const type = mime === 'image/webp' && opts.webp === false ? 'image/png' : mime;
      const size = Math.max(16, Math.round(w * h * q * bpp));
      const data = new Uint8Array(size);
      data[0] = w % 256;
      data[1] = h % 256;
      data[2] = Math.round(q * 100);
      return new Blob([data], { type });
    },
  };
  return { codec, encodes };
}

const photo = (w: number, h: number) => new Blob([JSON.stringify({ w, h })], { type: 'image/jpeg' });

describe('size selection', () => {
  it('keeps aspect ratio and never upscales', () => {
    expect(fitWidth(4000, 3000, 1200)).toEqual({ width: 1200, height: 900 });
    expect(fitWidth(800, 600, 1200)).toEqual({ width: 800, height: 600 });
    expect(fitWidth(3000, 4000, 400)).toEqual({ width: 400, height: 533 });
  });

  it('lowers quality first, then size, until the budget fits', async () => {
    const calls: [number, number][] = [];
    const res = await encodeWithinBudget(
      async (w, h, q) => {
        calls.push([w, q]);
        return new Blob([new Uint8Array(Math.round(w * h * q * 0.5))]);
      },
      { width: 4000, height: 3000 },
      LARGE,
    );
    expect(res.blob.size).toBeLessThanOrEqual(LARGE.maxBytes);
    expect(calls[0]).toEqual([1200, 0.8]);
    expect(calls[1]).toEqual([1200, 0.7]);
    expect(res.width).toBeLessThan(1200);
    expect(res.width).toBeGreaterThanOrEqual(480);
  });

  it('returns at the first try when small enough', async () => {
    let n = 0;
    const res = await encodeWithinBudget(async () => (n++, new Blob([new Uint8Array(1000)])), { width: 600, height: 400 }, THUMB);
    expect(n).toBe(1);
    expect(res).toMatchObject({ width: 400, height: 267, quality: 0.8 });
  });

  it('gives the smallest result when nothing fits above the minimum width', async () => {
    const res = await encodeWithinBudget(async (w) => new Blob([new Uint8Array(w * 1000)]), { width: 2000, height: 1000 }, { maxWidth: 400, maxBytes: 10, minWidth: 200 });
    expect(res.width).toBeGreaterThanOrEqual(200);
    expect(res.blob.size).toBe(res.width * 1000);
  });
});

describe('processImage', () => {
  beforeEach(() => resetWebpDetection());

  it('produces a ≤1200 px large image (<150 KB) and ≤400 px thumb (<30 KB) as WebP with hashed names', async () => {
    const { codec, encodes } = fakeCodec();
    const p = await processImage(photo(4032, 3024), 'rec1', codec);
    expect(p.mime).toBe('image/webp');
    expect(p.name).toMatch(/^rec1-[0-9a-f]{12}\.webp$/);
    expect(p.thumbName).toBe(p.name.replace('.webp', '-thumb.webp'));
    expect(p.blob.size).toBeLessThan(150 * 1024);
    expect(p.thumbBlob.size).toBeLessThan(30 * 1024);
    expect(p.blob.type).toBe('image/webp');
    expect(Math.max(...encodes.filter((e) => e.mime === 'image/webp').map((e) => e.w))).toBeLessThanOrEqual(1200);
    expect(p.placeholder).toMatch(/^data:image\/jpeg;base64,/);
    const ph = encodes.find((e) => e.mime === 'image/jpeg')!;
    expect(ph.w).toBe(16);
  });

  it('falls back to JPEG when the canvas cannot encode WebP (older iOS Safari)', async () => {
    const { codec, encodes } = fakeCodec({ webp: false });
    const p = await processImage(photo(2000, 1500), 'rec2', codec);
    expect(p.mime).toBe('image/jpeg');
    expect(p.name).toMatch(/^rec2-[0-9a-f]{12}\.jpg$/);
    expect(p.thumbName).toMatch(/-thumb\.jpg$/);
    expect(p.blob.type).toBe('image/jpeg');
    // after the probe, only JPEG is requested
    expect(encodes.slice(1).every((e) => e.mime === 'image/jpeg')).toBe(true);
  });

  it('does not upscale small images and hashes deterministically', async () => {
    const { codec, encodes } = fakeCodec({ bpp: 0.01 });
    const a = await processImage(photo(300, 200), 'r', codec);
    resetWebpDetection();
    const b = await processImage(photo(300, 200), 'r', fakeCodec({ bpp: 0.01 }).codec);
    expect(a.name).toBe(b.name);
    expect(encodes.filter((e) => e.w > 1).every((e) => e.w <= 300)).toBe(true);
  });
});

describe('image queue + layer with the mock adapter', () => {
  let db: RecipDb;
  let store: DexieImageStore;
  let queue: ImageSyncQueue;
  let remote: MockRemote;
  let adapter: MockSyncAdapter;
  beforeEach(() => {
    db = new RecipDb(`img-${Math.random()}`);
    store = new DexieImageStore(() => db);
    queue = new ImageSyncQueue(store, () => db);
    remote = new MockRemote();
    adapter = new MockSyncAdapter(remote);
  });

  const blob = (n: number) => new Blob([new Uint8Array([n, n, n])], { type: 'image/webp' });

  function layerFor(d: { store: DexieImageStore; queue: ImageSyncQueue }, a: MockSyncAdapter, images: string[] = [], offlineAll = false) {
    return new ImageLayer({
      store: d.store,
      queue: d.queue,
      codec: fakeCodec().codec,
      getAdapter: () => a,
      listImages: async (large) => images.filter((n) => large || n.includes('-thumb')),
      offlineAll: async () => offlineAll,
      isOnline: () => true,
      notify: () => undefined,
    });
  }

  it('uploads queued images in batches and clears the queue', async () => {
    for (let i = 0; i < 5; i++) await store.put(`r-${i}.webp`, blob(i));
    await queue.enqueue(['r-0.webp', 'r-1.webp', 'r-2.webp', 'r-3.webp', 'r-4.webp'], 'upload');
    const res = await queue.process(adapter, { batchFiles: 2 });
    expect(res.uploaded).toBe(5);
    expect(remote.commits).toHaveLength(3);
    expect([...remote.files.keys()].sort()).toEqual(['images/r-0.webp', 'images/r-1.webp', 'images/r-2.webp', 'images/r-3.webp', 'images/r-4.webp']);
    expect(await queue.count()).toBe(0);
  });

  it('replacing an image uploads the new files and deletes the old ones', async () => {
    const layer = layerFor({ store, queue }, adapter);
    const first = await layer.saveRecipeImage('rec', photo(1000, 800));
    await queue.process(adapter);
    expect(remote.files.has(`images/${first.image}`)).toBe(true);
    expect(remote.files.has(`images/${first.imageThumb}`)).toBe(true);

    const second = await layer.saveRecipeImage('rec', photo(1600, 1200));
    expect(second.image).not.toBe(first.image);
    await layer.discardImages([first.image, first.imageThumb]);
    expect(await store.has(first.image)).toBe(false);
    const res = await queue.process(adapter);
    expect(res).toMatchObject({ uploaded: 2, deleted: 2 });
    expect([...remote.files.keys()].sort()).toEqual([`images/${second.image}`, `images/${second.imageThumb}`].sort());
    expect(remote.commits).toHaveLength(2);
  });

  it('skips files that already exist remotely and deletes of never-uploaded files', async () => {
    remote.apply([{ path: 'images/a.webp', content: new Uint8Array([1]), encoding: 'binary' }]);
    await store.put('a.webp', blob(1));
    await queue.enqueue(['a.webp'], 'upload');
    await queue.enqueue(['never.webp'], 'delete');
    const res = await queue.process(adapter);
    expect(res).toMatchObject({ uploaded: 0, deleted: 0 });
    expect(remote.commits).toHaveLength(1);
    expect(await queue.count()).toBe(0);
  });

  it('retries an image commit after a conflict', async () => {
    await store.put('x.webp', blob(1));
    await queue.enqueue(['x.webp'], 'upload');
    adapter.beforeCommit = () => void remote.apply([{ path: 'data/notes.json', content: '{}', encoding: 'utf-8' }]);
    const res = await queue.process(adapter);
    expect(res.uploaded).toBe(1);
    expect(remote.files.has('images/x.webp')).toBe(true);
    expect(remote.files.has('data/notes.json')).toBe(true);
  });

  it('keeps the queue when offline', async () => {
    await store.put('x.webp', blob(1));
    await queue.enqueue(['x.webp'], 'upload');
    adapter.offline = true;
    await expect(queue.process(adapter)).rejects.toMatchObject({ kind: 'offline' });
    expect(await queue.count()).toBe(1);
  });

  it('second device prefetches thumbnails after sync and loads large images on demand', async () => {
    const layerA = layerFor({ store, queue }, adapter);
    const img = await layerA.saveRecipeImage('rec', photo(1000, 800));
    await layerA.afterSync(adapter, { unchanged: false });
    expect(remote.files.has(`images/${img.image}`)).toBe(true);

    const dbB = new RecipDb(`img-b-${Math.random()}`);
    const storeB = new DexieImageStore(() => dbB);
    const adapterB = new MockSyncAdapter(remote);
    const layerB = layerFor({ store: storeB, queue: new ImageSyncQueue(storeB, () => dbB) }, adapterB, [img.image, img.imageThumb]);
    await layerB.afterSync(adapterB, { unchanged: false });
    expect(await storeB.has(img.imageThumb)).toBe(true);
    expect(await storeB.has(img.image)).toBe(false);

    const large = await layerB.resolve(img.image);
    expect(large?.size).toBeGreaterThan(0);
    expect(await storeB.has(img.image)).toBe(true);
    const reads = adapterB.calls.readBinary;
    await layerB.resolve(img.image);
    expect(adapterB.calls.readBinary).toBe(reads);
  });

  it('downloads all large images when "offline all" is on', async () => {
    remote.apply([
      { path: 'images/r-1.webp', content: new Uint8Array([1]), encoding: 'binary' },
      { path: 'images/r-1-thumb.webp', content: new Uint8Array([2]), encoding: 'binary' },
    ]);
    const layer = layerFor({ store, queue }, adapter, ['r-1.webp', 'r-1-thumb.webp'], true);
    await layer.afterSync(adapter, { unchanged: false });
    expect(await store.list()).toEqual(['r-1-thumb.webp', 'r-1.webp']);
    expect(await store.usage()).toEqual({ count: 2, bytes: 2 });
  });
});
