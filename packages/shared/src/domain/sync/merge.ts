import type { SyncRecord } from '../../models/base';

export const TOMBSTONE_TTL_DAYS = 30;

/** true if `a` wins over `b` (later updatedAt; tie → higher updatedBy, then JSON order). */
export function wins(a: SyncRecord, b: SyncRecord): boolean {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  const da = a.updatedBy ?? '';
  const db = b.updatedBy ?? '';
  if (da !== db) return da > db;
  return JSON.stringify(a) > JSON.stringify(b);
}

/**
 * Merges two record sets per record (last-write-wins). Deterministic: both
 * devices get identical results. Tombstones older than 30 days are purged.
 * NOTE: baseline – the sync work stream owns and extends this; signature frozen.
 */
export function mergeRecords<T extends SyncRecord>(
  local: readonly T[],
  remote: readonly T[],
  opts: { now?: Date; tombstoneTtlDays?: number } = {},
): T[] {
  const byId = new Map<string, T>();
  for (const r of remote) byId.set(r.id, r);
  for (const l of local) {
    const r = byId.get(l.id);
    if (!r || wins(l, r)) byId.set(l.id, l);
  }
  const cutoff = (opts.now ?? new Date()).getTime() - (opts.tombstoneTtlDays ?? TOMBSTONE_TTL_DAYS) * 86_400_000;
  return [...byId.values()]
    .filter((r) => !(r.deleted && Date.parse(r.updatedAt) < cutoff))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
