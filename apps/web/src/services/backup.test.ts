import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initDevice } from '../data/device';
import { db, resetDb } from '../data/db';
import { repos } from '../repositories';
import { canShareFiles, exportBackup, importBackup, shareFile, shareableFile } from './backup';

const NAME = 'recip-backup-2026-01-02.json';
const blob = new Blob(['{"erfunden":true}'], { type: 'application/json' });

// jsdom files have no text()
const read = (file: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(file);
  });

beforeAll(async () => {
  await initDevice();
});

beforeEach(() => {
  resetDb();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sharing the backup', () => {
  it('shares the same content as a text file', async () => {
    const file = shareableFile(blob, NAME);
    expect(file.name).toBe('recip-backup-2026-01-02.txt');
    expect(file.type).toBe('text/plain');
    expect(await read(file)).toBe('{"erfunden":true}');
  });

  it('asks canShare about the kind of file that is shared', () => {
    const canShare = vi.fn<(data: ShareData) => boolean>(() => true);
    vi.stubGlobal('navigator', { canShare });
    expect(canShareFiles()).toBe(true);
    const probe = canShare.mock.calls[0]?.[0].files?.[0];
    expect(probe?.name).toBe('recip.txt');
    expect(probe?.type).toBe('text/plain');
  });

  it('hands that file to the share sheet', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(async () => {});
    vi.stubGlobal('navigator', { share });
    expect(await shareFile(blob, NAME)).toBe('shared');
    const file = share.mock.calls[0]?.[0].files?.[0];
    expect(file?.name).toBe('recip-backup-2026-01-02.txt');
    expect(file?.type).toBe('text/plain');
  });

  it.each([
    ['AbortError', 'cancelled'],
    ['NotAllowedError', 'failed'],
  ])('reports %s as %s, without a second attempt', async (name, result) => {
    const share = vi.fn(async () => {
      throw new DOMException('nein', name);
    });
    vi.stubGlobal('navigator', { share });
    expect(await shareFile(blob, NAME)).toBe(result);
    expect(share).toHaveBeenCalledTimes(1);
  });
});

describe('reading a backup back', () => {
  it('downloads .json, and both that and the shared .txt import the same data', async () => {
    await repos.recipes.put({ id: 'r1', title: 'Erfundene Testsuppe' } as Parameters<typeof repos.recipes.put>[0]);
    const exported = await exportBackup();
    expect(exported.filename).toMatch(/^recip-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(exported.blob.type).toBe('application/json');

    for (const file of [new File([exported.blob], exported.filename), shareableFile(exported.blob, exported.filename)]) {
      resetDb();
      expect(await importBackup(await read(file))).toBeGreaterThan(0);
      expect((await db.table('recipes').get('r1'))?.title).toBe('Erfundene Testsuppe');
    }
  });
});
