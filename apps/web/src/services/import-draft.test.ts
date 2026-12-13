import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initDevice } from '../data/device';
import { db, resetDb } from '../data/db';
import { buildBackup } from './backup';
import { DRAFT_MAX_AGE_MS, discardImportDraft, draftFiles, loadImportDraft, pruneImportDrafts, saveImportDraft } from './import-draft';

const shot = (text: string) => new File([text], `${text}.png`, { type: 'image/png' });

beforeAll(async () => {
  await initDevice();
});

beforeEach(() => {
  resetDb();
});

describe('import drafts', () => {
  it('stores link and pictures in their order and gives them back', async () => {
    await saveImportDraft('url', { url: ' https://example.org/a ', images: [shot('one'), shot('two')] });
    const d = await loadImportDraft('url');
    expect(d?.url).toBe('https://example.org/a');
    expect(d?.step).toBe('pick');
    // (the test database does not copy blobs faithfully; the order of real pictures is checked in e2e)
    expect(d?.images).toHaveLength(2);
    expect(draftFiles(d!).every((f) => f instanceof File)).toBe(true);
    // the other kind is separate
    expect(await loadImportDraft('screenshots')).toBeUndefined();
  });

  it('keeps the recognition step', async () => {
    await saveImportDraft('screenshots', { images: [shot('a')], step: 'recognize' });
    expect((await loadImportDraft('screenshots'))?.step).toBe('recognize');
  });

  it('without pictures there is no draft', async () => {
    await saveImportDraft('url', { url: 'https://example.org/a', images: [shot('a')] });
    await saveImportDraft('url', { url: 'https://example.org/a', images: [] });
    expect(await loadImportDraft('url')).toBeUndefined();
  });

  it('is removed when discarded', async () => {
    await saveImportDraft('screenshots', { images: [shot('a')] });
    await discardImportDraft('screenshots');
    expect(await loadImportDraft('screenshots')).toBeUndefined();
  });

  it('expires after 7 days', async () => {
    const saved = new Date('2026-12-01T10:00:00Z');
    await saveImportDraft('url', { url: 'https://example.org/a', images: [shot('a')] }, saved);
    await saveImportDraft('screenshots', { images: [shot('b')] }, new Date('2026-12-07T10:00:00Z'));
    const justBefore = new Date(saved.getTime() + DRAFT_MAX_AGE_MS - 1000);
    expect(await loadImportDraft('url', justBefore)).toBeDefined();
    const after = new Date(saved.getTime() + DRAFT_MAX_AGE_MS + 1000);
    expect(await pruneImportDrafts(after)).toBe(1);
    expect(await db.importDrafts.get('url')).toBeUndefined();
    expect(await loadImportDraft('screenshots', after)).toBeDefined();
    // loading an expired draft removes it as well
    expect(await loadImportDraft('screenshots', new Date('2026-12-20T10:00:00Z'))).toBeUndefined();
    expect(await db.importDrafts.count()).toBe(0);
  });

  it('never lands in the outbox or the backup', async () => {
    await saveImportDraft('url', { url: 'https://example.org/a', images: [shot('a')] });
    expect(await db.outbox.count()).toBe(0);
    const backup = await buildBackup();
    expect(Object.keys(backup.collections)).not.toContain('importDrafts');
    expect(JSON.stringify(backup)).not.toContain('example.org/a');
  });
});
