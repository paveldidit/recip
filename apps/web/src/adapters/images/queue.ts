import type { FileChange, ImageStore, RemoteSnapshot, SyncAdapter } from '@recip/shared';
import { db as globalDb, type ImageQueueEntry, type RecipDb } from '../../data/db';
import { blobBytes, remoteImagePath } from './encode';

export interface QueueRunResult {
  uploaded: number;
  deleted: number;
  /** Snapshot after the run (files updated with our own changes). */
  snapshot?: RemoteSnapshot;
}

export interface QueueOptions {
  /** Max files per commit. */
  batchFiles?: number;
  /** Max bytes per commit. */
  batchBytes?: number;
  maxAttempts?: number;
}

/**
 * Image upload/delete queue (`imageQueue`). Runs after the data sync, in
 * separate batched commits, so it never blocks the data. Image files are
 * immutable: replacing an image = upload new names + delete the old ones.
 */
export class ImageSyncQueue {
  constructor(
    private readonly store: ImageStore,
    private readonly getDb: () => RecipDb = () => globalDb,
  ) {}

  private get table() {
    return this.getDb().imageQueue;
  }

  async enqueue(names: (string | undefined)[], op: ImageQueueEntry['op']): Promise<void> {
    const queuedAt = new Date().toISOString();
    const list = names.filter((n): n is string => !!n);
    if (list.length) await this.table.bulkPut(list.map((name) => ({ name, op, queuedAt, attempts: 0 })));
  }

  count(): Promise<number> {
    return this.table.count();
  }

  async process(adapter: SyncAdapter, opts: QueueOptions = {}): Promise<QueueRunResult> {
    const batchFiles = opts.batchFiles ?? 20;
    const batchBytes = opts.batchBytes ?? 3 * 1024 * 1024;
    const maxAttempts = opts.maxAttempts ?? 5;
    const result: QueueRunResult = { uploaded: 0, deleted: 0 };
    if ((await this.table.count()) === 0) return result;

    let snapshot = await fullSnapshot(adapter);
    let conflicts = 0;
    for (;;) {
      const entries = await this.table.orderBy('queuedAt').toArray();
      if (entries.length === 0) break;
      const changes: FileChange[] = [];
      const included: ImageQueueEntry[] = [];
      const done: ImageQueueEntry[] = [];
      let bytes = 0;
      for (const e of entries) {
        if (changes.length >= batchFiles) break;
        const path = remoteImagePath(e.name);
        const exists = snapshot.files.has(path);
        if (e.op === 'delete') {
          if (exists) {
            changes.push({ path, delete: true });
            included.push(e);
          } else done.push(e);
          continue;
        }
        if (exists) {
          done.push(e); // immutable: same name = same content
          continue;
        }
        const blob = await this.store.get(e.name);
        if (!blob) {
          done.push(e); // nothing to upload any more
          continue;
        }
        if (changes.length > 0 && bytes + blob.size > batchBytes) break;
        changes.push({ path, content: await blobBytes(blob), encoding: 'binary' });
        included.push(e);
        bytes += blob.size;
      }
      await this.removeIfUnchanged(done);
      if (changes.length === 0) {
        if (done.length === 0) break;
        continue;
      }
      const uploads = included.filter((e) => e.op === 'upload').length;
      const deletes = included.length - uploads;
      const res = await adapter.commit(snapshot.version || undefined, changes, `images: ${uploads} added, ${deletes} removed`);
      if (!res.ok) {
        if (++conflicts >= maxAttempts) throw new Error('image commit conflict persisted');
        snapshot = await fullSnapshot(adapter);
        continue;
      }
      const files = new Map(snapshot.files);
      for (const ch of changes) {
        if ('delete' in ch) files.delete(ch.path);
        else files.set(ch.path, { path: ch.path, sha: '' });
      }
      snapshot = { version: res.version, files };
      await this.removeIfUnchanged(included);
      result.uploaded += uploads;
      result.deleted += deletes;
    }
    result.snapshot = snapshot;
    return result;
  }

  /** Removes queue entries unless they were re-queued (new op/time) meanwhile. */
  private async removeIfUnchanged(entries: ImageQueueEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await this.getDb().transaction('rw', this.table, async () => {
      const current = await this.table.bulkGet(entries.map((e) => e.name));
      const keys = current
        .filter((c, i): c is ImageQueueEntry => !!c && c.queuedAt === entries[i]!.queuedAt && c.op === entries[i]!.op)
        .map((c) => c.name);
      await this.table.bulkDelete(keys);
    });
  }
}

async function fullSnapshot(adapter: SyncAdapter): Promise<RemoteSnapshot> {
  const s = await adapter.fetchSnapshot();
  if (s === 'unchanged') throw new Error('unexpected unchanged snapshot');
  return s;
}
