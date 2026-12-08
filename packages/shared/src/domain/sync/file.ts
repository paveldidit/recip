import type { CollectionFile, SyncRecord } from '../../models/base';

/** JSON with object keys sorted recursively – identical data gives identical text on every device. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortKeys(value)) ?? 'null';
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value).sort()) {
      const v = (value as Record<string, unknown>)[k];
      if (v !== undefined) out[k] = sortKeys(v);
    }
    return out;
  }
  return value;
}

/**
 * Serialises a collection file: records sorted by id, keys sorted, one record
 * per line (small diffs in the data repo, byte-identical across devices).
 */
export function serializeCollectionFile(file: CollectionFile): string {
  const records = [...file.records].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (records.length === 0) return `{"schemaVersion":${file.schemaVersion},"records":[]}\n`;
  return `{"schemaVersion":${file.schemaVersion},"records":[\n${records.map((r) => stableStringify(r)).join(',\n')}\n]}\n`;
}

/** Parses a collection file; tolerates a bare array (= schemaVersion 1). Throws on invalid JSON. */
export function parseCollectionFile(text: string): CollectionFile {
  const raw: unknown = JSON.parse(text);
  if (Array.isArray(raw)) return { schemaVersion: 1, records: raw.filter(isSyncRecord) };
  if (!raw || typeof raw !== 'object') throw new Error('invalid collection file');
  const o = raw as { schemaVersion?: unknown; records?: unknown };
  const schemaVersion = typeof o.schemaVersion === 'number' ? o.schemaVersion : 1;
  const records = Array.isArray(o.records) ? o.records.filter(isSyncRecord) : [];
  return { schemaVersion, records };
}

export function isSyncRecord(r: unknown): r is SyncRecord {
  return !!r && typeof r === 'object' && typeof (r as SyncRecord).id === 'string' && typeof (r as SyncRecord).updatedAt === 'string';
}
