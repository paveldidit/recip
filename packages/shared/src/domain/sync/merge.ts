import type { SyncRecord } from '../../models/base';
import { stableStringify } from './file';

// Sibling modules are re-exported here so the package index needs only one line.
export * from './file';
export * from './migrate';

export const TOMBSTONE_TTL_DAYS = 30;

/**
 * true if `a` wins over `b`: later updatedAt; tie → higher updatedBy (deviceId);
 * still tied → larger canonical JSON. Total order, so both devices always pick
 * the same winner.
 */
export function wins(a: SyncRecord, b: SyncRecord): boolean {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  const da = a.updatedBy ?? '';
  const db = b.updatedBy ?? '';
  if (da !== db) return da > db;
  return stableStringify(a) > stableStringify(b);
}

/** true if the record is a tombstone older than the TTL (can be dropped everywhere). */
export function isExpiredTombstone(r: SyncRecord, now: Date = new Date(), ttlDays = TOMBSTONE_TTL_DAYS): boolean {
  if (!r.deleted) return false;
  const t = Date.parse(r.updatedAt);
  return Number.isFinite(t) && t < now.getTime() - ttlDays * 86_400_000;
}

/**
 * Merges two record sets per record (last-write-wins). Deterministic: both
 * devices get identical results. Tombstones older than 30 days are purged.
 *
 * - A delete is just a newer version (tombstone) – it wins over older edits.
 * - An edit newer than the tombstone "resurrects" the record (LWW on purpose,
 *   e.g. re-adding a favourite).
 * - Records are taken as they are (never rebuilt), so unknown fields survive.
 * Result is sorted by id.
 */
export function mergeRecords<T extends SyncRecord>(
  local: readonly T[],
  remote: readonly T[],
  opts: { now?: Date; tombstoneTtlDays?: number } = {},
): T[] {
  const byId = new Map<string, T>();
  for (const r of remote) {
    const prev = byId.get(r.id);
    if (!prev || wins(r, prev)) byId.set(r.id, r);
  }
  for (const l of local) {
    const r = byId.get(l.id);
    if (!r || wins(l, r)) byId.set(l.id, l);
  }
  const now = opts.now ?? new Date();
  return [...byId.values()].filter((r) => !isExpiredTombstone(r, now, opts.tombstoneTtlDays)).sort(compareIds);
}

function compareIds(a: SyncRecord, b: SyncRecord): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Records of `next` that differ from `prev` (canonical JSON) + ids that are gone in `next`. */
export function diffRecords<T extends SyncRecord>(prev: readonly T[], next: readonly T[]): { changed: T[]; removedIds: string[] } {
  const before = new Map(prev.map((r) => [r.id, stableStringify(r)]));
  const changed = next.filter((r) => before.get(r.id) !== stableStringify(r));
  const nextIds = new Set(next.map((r) => r.id));
  const removedIds = prev.filter((r) => !nextIds.has(r.id)).map((r) => r.id);
  return { changed, removedIds };
}

/** Highest updatedAt among the records (fed into the hybrid clock). */
export function maxUpdatedAt(records: readonly SyncRecord[]): string | undefined {
  let max: string | undefined;
  for (const r of records) if (r.updatedAt && (!max || r.updatedAt > max)) max = r.updatedAt;
  return max;
}
