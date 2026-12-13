import { useEffect, useState } from 'react';
import { db } from '../data/db';
import { canvasCodec } from '../adapters/images/process';
import { useLive } from './live';

/**
 * Profile pictures (decision 172). They stay on this phone: a local Dexie table, never written
 * through a repository, so nothing lands in the outbox, the sync or the backup file.
 * Each phone can have its own pictures for both profiles.
 */

export const PROFILE_IMAGE_SIZE = 256;

/** Turns any picture into a square of `size` px (centre cut-out). Replaced in tests. */
export type SquareEncoder = (source: Blob, size: number) => Promise<Blob>;

export const encodeSquare: SquareEncoder = async (source, size) => {
  const img = await canvasCodec.decode(source);
  try {
    const side = Math.min(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas not available');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.source, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    const encode = (mime: string) =>
      new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), mime, 0.85));
    const webp = await encode('image/webp');
    // older iOS Safari can't write WebP and silently returns PNG
    return webp.type === 'image/webp' ? webp : await encode('image/jpeg');
  } finally {
    img.close();
  }
};

export async function setProfileImage(profileId: string, source: Blob, encode: SquareEncoder = encodeSquare): Promise<void> {
  const blob = await encode(source, PROFILE_IMAGE_SIZE);
  await db.profileImages.put({ profileId, blob, updatedAt: new Date().toISOString() });
}

export async function removeProfileImage(profileId: string): Promise<void> {
  await db.profileImages.delete(profileId);
}

export async function getProfileImage(profileId: string): Promise<Blob | undefined> {
  return (await db.profileImages.get(profileId))?.blob;
}

/** Object URL of the profile picture; undefined while loading or when there is none. */
export function useProfileImage(profileId: string | undefined): string | undefined {
  const entry = useLive(() => (profileId ? db.profileImages.get(profileId) : undefined), [profileId]);
  const blob = entry?.blob;
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) {
      setUrl(undefined);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
