import type { ImageStore } from '@recip/shared';
import { db as globalDb, type RecipDb } from '../../data/db';

/** Local image cache in IndexedDB (`imageBlobs`). Images are immutable. */
export class DexieImageStore implements ImageStore {
  constructor(private readonly getDb: () => RecipDb = () => globalDb) {}

  async get(name: string): Promise<Blob | undefined> {
    return (await this.getDb().imageBlobs.get(name))?.blob;
  }

  async has(name: string): Promise<boolean> {
    return (await this.getDb().imageBlobs.where('name').equals(name).count()) > 0;
  }

  async put(name: string, blob: Blob): Promise<void> {
    await this.getDb().imageBlobs.put({ name, blob, size: blob.size, cachedAt: new Date().toISOString() });
  }

  async delete(name: string): Promise<void> {
    await this.getDb().imageBlobs.delete(name);
  }

  async list(): Promise<string[]> {
    return (await this.getDb().imageBlobs.toCollection().primaryKeys()) as string[];
  }

  async usage(): Promise<{ count: number; bytes: number }> {
    let count = 0;
    let bytes = 0;
    await this.getDb().imageBlobs.each((e) => {
      count++;
      bytes += e.size;
    });
    return { count, bytes };
  }
}
