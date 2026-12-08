import type { ImageStore, RemoteSnapshot, SyncAdapter } from '@recip/shared';
import { mimeForName, remoteImagePath } from './encode';
import { processImage, type ImageCodec } from './process';
import type { ImageSyncQueue } from './queue';

export interface ImageLayerDeps {
  store: ImageStore;
  queue: ImageSyncQueue;
  codec: ImageCodec;
  getAdapter: () => SyncAdapter | undefined;
  /** Image names referenced by recipes (thumbnails; large images too if `includeLarge`). */
  listImages: (includeLarge: boolean) => Promise<string[]>;
  offlineAll: () => Promise<boolean>;
  isOnline: () => boolean;
  notify: (name: string) => void;
  log?: (level: 'info' | 'warn', message: string, n?: number) => void;
  /** Loads a remote URL through the worker's image proxy. */
  fetchRemote?: (url: string) => Promise<Blob | undefined>;
  now?: () => number;
}

const SNAPSHOT_REFRESH_MS = 30_000;
const DOWNLOAD_CONCURRENCY = 3;

/**
 * Local image cache + background transfer:
 * - after each data sync: process the upload/delete queue, then prefetch
 *   missing thumbnails (and all large images when "offline-all" is on);
 * - large images on demand (`resolve`) when first opened.
 */
export class ImageLayer {
  private known?: RemoteSnapshot;
  private knownAt = 0;
  private running?: Promise<void>;
  private lastMissingKey?: string;
  private readonly inflight = new Map<string, Promise<Blob | undefined>>();

  constructor(private readonly d: ImageLayerDeps) {}

  /** Data sync finished → images (never blocks the data sync, single-flight). */
  afterSync(adapter: SyncAdapter, sync: { snapshot?: RemoteSnapshot; unchanged: boolean }): Promise<void> {
    if (sync.snapshot) this.setKnown(sync.snapshot);
    if (this.running) return this.running;
    this.running = this.transfer(adapter, sync.unchanged).finally(() => (this.running = undefined));
    return this.running;
  }

  private setKnown(s: RemoteSnapshot) {
    this.known = s;
    this.knownAt = (this.d.now ?? Date.now)();
  }

  private async transfer(adapter: SyncAdapter, remoteUnchanged: boolean): Promise<void> {
    if ((await this.d.queue.count()) > 0) {
      const q = await this.d.queue.process(adapter);
      const n = q.uploaded + q.deleted;
      if (n > 0) this.d.log?.('info', 'images', n);
    }
    const missing = await this.missing(await this.d.listImages(await this.d.offlineAll()));
    if (missing.length === 0) return;
    const key = missing.join('|');
    if (remoteUnchanged && key === this.lastMissingKey) return; // nothing new on the remote
    this.lastMissingKey = key;
    const n = await this.download(adapter, missing);
    if (n > 0) this.d.log?.('info', 'downloaded', n);
  }

  /** Downloads all large images now (setting "Alle Bilder offline verfügbar machen"). */
  async downloadAll(): Promise<number> {
    const adapter = this.d.getAdapter();
    if (!adapter || !this.d.isOnline()) return 0;
    return this.download(adapter, await this.missing(await this.d.listImages(true)));
  }

  private async missing(names: string[]): Promise<string[]> {
    const out: string[] = [];
    for (const n of new Set(names)) if (!(await this.d.store.has(n))) out.push(n);
    return out;
  }

  private hasFile(s: RemoteSnapshot | undefined, name: string): boolean {
    return !!s?.files.get(remoteImagePath(name))?.sha;
  }

  private async snapshotFor(adapter: SyncAdapter, names: string[]): Promise<RemoteSnapshot | undefined> {
    const now = (this.d.now ?? Date.now)();
    if (names.every((n) => this.hasFile(this.known, n))) return this.known;
    if (this.known && now - this.knownAt < SNAPSHOT_REFRESH_MS) return this.known;
    const s = await adapter.fetchSnapshot();
    if (s !== 'unchanged') this.setKnown(s);
    return this.known;
  }

  private async download(adapter: SyncAdapter, names: string[]): Promise<number> {
    if (names.length === 0) return 0;
    const snap = await this.snapshotFor(adapter, names);
    const todo = names.filter((n) => this.hasFile(snap, n));
    let count = 0;
    let i = 0;
    const worker = async () => {
      while (i < todo.length) {
        const name = todo[i++]!;
        if (await this.fetchOne(adapter, snap!, name)) count++;
      }
    };
    await Promise.all(Array.from({ length: Math.min(DOWNLOAD_CONCURRENCY, todo.length) }, worker));
    return count;
  }

  private fetchOne(adapter: SyncAdapter, snap: RemoteSnapshot, name: string): Promise<Blob | undefined> {
    const running = this.inflight.get(name);
    if (running) return running;
    const p = (async () => {
      const info = snap.files.get(remoteImagePath(name));
      if (!info?.sha) return undefined;
      const bytes = await adapter.readBinary(info);
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mimeForName(name) });
      await this.d.store.put(name, blob);
      this.d.notify(name);
      return blob;
    })().finally(() => this.inflight.delete(name));
    this.inflight.set(name, p);
    return p;
  }

  /** Resolver for useImageUrl: local cache first, otherwise download (online) and cache. */
  async resolve(name: string): Promise<Blob | undefined> {
    const local = await this.d.store.get(name);
    if (local) return local;
    const adapter = this.d.getAdapter();
    if (!adapter || !this.d.isOnline()) return undefined;
    try {
      const snap = await this.snapshotFor(adapter, [name]);
      if (!snap || !this.hasFile(snap, name)) return undefined;
      return await this.fetchOne(adapter, snap, name);
    } catch {
      return undefined;
    }
  }

  async saveRecipeImage(recipeId: string, source: Blob) {
    const p = await processImage(source, recipeId, this.d.codec);
    await this.d.store.put(p.name, p.blob);
    await this.d.store.put(p.thumbName, p.thumbBlob);
    await this.d.queue.enqueue([p.name, p.thumbName], 'upload');
    return { image: p.name, imageThumb: p.thumbName, imagePlaceholder: p.placeholder };
  }

  async saveRecipeImageFromUrl(recipeId: string, url: string) {
    const blob = await this.d.fetchRemote?.(url);
    return blob ? this.saveRecipeImage(recipeId, blob) : undefined;
  }

  /** Old images: delete locally, queue remote deletion. */
  async discardImages(names: (string | undefined)[]): Promise<void> {
    const list = names.filter((n): n is string => !!n);
    if (list.length === 0) return;
    await this.d.queue.enqueue(list, 'delete');
    for (const n of list) await this.d.store.delete(n);
  }
}
