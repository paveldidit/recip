import { beforeAll, describe, expect, it } from 'vitest';
import { initDevice } from '../data/device';
import { repos } from '../repositories';
import {
  addToCollection,
  createCollection,
  deleteCollection,
  entryId,
  getCollectionRecipeIds,
  getCollections,
  removeFromCollection,
  restoreCollection,
  setRecipeCollections,
  updateCollection,
} from './collections';

beforeAll(async () => {
  await initDevice();
});

describe('collections service', () => {
  it('creates, renames and lists collections sorted by name', async () => {
    const b = await createCollection({ name: ' Zweite ', emoji: '🍝', color: 'sand' });
    const a = await createCollection({ name: 'Achte' });
    expect(b.name).toBe('Zweite');
    await updateCollection(a.id, { name: 'Anfang', emoji: '' });
    const list = await getCollections();
    expect(list.map((c) => c.name).slice(0, 2)).toEqual(['Anfang', 'Zweite']);
    expect(list.find((c) => c.id === b.id)?.emoji).toBe('🍝');
    expect(list.find((c) => c.id === a.id)?.emoji).toBeUndefined();
  });

  it('adds entries with deterministic ids and removes them again', async () => {
    const c = await createCollection({ name: 'Gäste' });
    await addToCollection(c.id, ['r1', 'r2', 'r1']);
    expect((await repos.collectionEntries.where('collectionId', c.id)).map((e) => e.id).sort()).toEqual([
      entryId(c.id, 'r1'),
      entryId(c.id, 'r2'),
    ]);
    await removeFromCollection(c.id, 'r1');
    expect(await repos.collectionEntries.get(entryId(c.id, 'r1'))).toBeUndefined();
    // re-adding revives the tombstoned record
    await addToCollection(c.id, ['r1']);
    expect(await repos.collectionEntries.get(entryId(c.id, 'r1'))).toBeDefined();
    expect((await getCollectionRecipeIds()).get(c.id)?.sort()).toEqual(['r1', 'r2']);
  });

  it('sets the collections of one recipe exactly', async () => {
    const c1 = await createCollection({ name: 'Eins' });
    const c2 = await createCollection({ name: 'Zwei' });
    await setRecipeCollections('rx', [c1.id, c2.id]);
    await setRecipeCollections('rx', [c2.id]);
    const entries = await repos.collectionEntries.where('recipeId', 'rx');
    expect(entries.map((e) => e.collectionId)).toEqual([c2.id]);
  });

  it('deleting a collection removes its entries but not other collections', async () => {
    const c1 = await createCollection({ name: 'Weg' });
    const c2 = await createCollection({ name: 'Bleibt' });
    await addToCollection(c1.id, ['ry']);
    await addToCollection(c2.id, ['ry']);
    await deleteCollection(c1.id);
    expect(await repos.collections.get(c1.id)).toBeUndefined();
    expect(await repos.collectionEntries.where('collectionId', c1.id)).toEqual([]);
    expect(await repos.collectionEntries.where('collectionId', c2.id)).toHaveLength(1);
  });

  it('"Rückgängig" brings a deleted collection back with its recipes (U42)', async () => {
    const c = await createCollection({ name: 'Zurück' });
    await addToCollection(c.id, ['ra', 'rb']);
    const entryIds = await deleteCollection(c.id);
    expect(entryIds).toHaveLength(2);
    await restoreCollection(c.id, entryIds);
    expect((await repos.collections.get(c.id))?.name).toBe('Zurück');
    expect((await repos.collectionEntries.where('collectionId', c.id)).map((e) => e.recipeId).sort()).toEqual(['ra', 'rb']);
  });
});

describe('collection emoji (U31)', () => {
  it('accepts exactly one emoji', async () => {
    const { parseCollectionEmoji, collectionEmoji } = await import('./collections');
    expect(parseCollectionEmoji('🎄')).toBe('🎄');
    expect(parseCollectionEmoji(' 👨‍👩‍👧 ')).toBe('👨‍👩‍👧');
    expect(parseCollectionEmoji('🇮🇹')).toBe('🇮🇹');
    expect(parseCollectionEmoji('')).toBe('');
    expect(parseCollectionEmoji('Tanne')).toBeUndefined();
    expect(parseCollectionEmoji('🎄🎁')).toBeUndefined();
    expect(collectionEmoji('Tann')).toBe('');
  });
});
