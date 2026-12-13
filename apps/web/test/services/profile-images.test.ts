import { beforeEach, describe, expect, it } from 'vitest';
import { stableStringify } from '@recip/shared';
import { db, resetDb } from '../../src/data/db';
import { initDevice } from '../../src/data/device';
import { buildBackup } from '../../src/services/backup';
import { getProfileImage, PROFILE_IMAGE_SIZE, removeProfileImage, setProfileImage, type SquareEncoder } from '../../src/services/profile-images';
import { saveProfile } from '../../src/services/settings';

/** No canvas in tests: the "encoded" picture records the size it was asked for. */
let sizes: number[] = [];
const fakeEncode: SquareEncoder = async (_source, size) => {
  sizes.push(size);
  return new Blob([`square-${size}`], { type: 'image/webp' });
};

beforeEach(async () => {
  resetDb();
  await initDevice();
  sizes = [];
});

describe('profile pictures (decision 172)', () => {
  it('stores a square picture per profile, only on this phone', async () => {
    const p = await saveProfile('Anna', 'p1');
    const outboxBefore = await db.outbox.toArray();
    await setProfileImage(p.id, new Blob(['photo'], { type: 'image/jpeg' }), fakeEncode);

    // (jsdom blobs do not survive fake-indexeddb's structured clone with their content, so check the entry)
    expect(sizes).toEqual([PROFILE_IMAGE_SIZE]);
    expect(await db.profileImages.count()).toBe(1);
    expect(await getProfileImage(p.id)).toBeDefined();
    // nothing to sync: the outbox is exactly as before
    expect(await db.outbox.toArray()).toEqual(outboxBefore);

    await removeProfileImage(p.id);
    expect(await getProfileImage(p.id)).toBeUndefined();
    expect(await db.outbox.toArray()).toEqual(outboxBefore);
  });

  it('leaves the profile record and the backup file unchanged', async () => {
    const p = await saveProfile('Ben', 'p2');
    const before = stableStringify((await buildBackup(new Date(0))).collections);
    await setProfileImage(p.id, new Blob(['photo']), fakeEncode);
    const backup = await buildBackup(new Date(0));
    const text = stableStringify(backup.collections);
    expect(text).toBe(before);
    expect(Object.keys(backup.collections)).not.toContain('profileImages');
    expect(text).not.toContain('profileImage');
  });
});
