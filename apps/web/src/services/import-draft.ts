import { useCallback, useEffect, useRef, useState } from 'react';
import { db, type ImportDraftEntry } from '../data/db';

/**
 * Started imports (decisions 184–188): link + screenshots and the screenshot import keep their
 * picked pictures on this phone, so switching apps, an accidental tap or closing the app loses nothing.
 * A local Dexie table, never written through a repository: nothing lands in the outbox, the sync or
 * the backup file. One draft per kind; after 7 days it is removed without a notice.
 */

export type ImportDraftKind = ImportDraftEntry['kind'];
export type ImportDraft = ImportDraftEntry;
export type ImportDraftStep = ImportDraftEntry['step'];

export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface DraftContent {
  url?: string;
  images: Blob[];
  step?: ImportDraftStep;
  /** Recipe the import overwrites ("Überschreiben" was chosen, decision 197). */
  replaceId?: string;
}

const expired = (d: ImportDraft, now: Date) => now.getTime() - Date.parse(d.updatedAt) > DRAFT_MAX_AGE_MS;

/** Stores the draft; without pictures there is no draft, an old one is removed. */
export async function saveImportDraft(kind: ImportDraftKind, content: DraftContent, now = new Date()): Promise<void> {
  if (content.images.length === 0) return discardImportDraft(kind);
  const url = content.url?.trim();
  await db.importDrafts.put({
    kind,
    ...(url ? { url } : {}),
    images: [...content.images],
    step: content.step ?? 'pick',
    ...(content.replaceId ? { replaceId: content.replaceId } : {}),
    updatedAt: now.toISOString(),
  });
}

/** The stored draft, or undefined; a draft older than 7 days is removed instead. */
export async function loadImportDraft(kind: ImportDraftKind, now = new Date()): Promise<ImportDraft | undefined> {
  const d = await db.importDrafts.get(kind);
  if (!d) return undefined;
  if (expired(d, now) || d.images.length === 0) {
    await discardImportDraft(kind);
    return undefined;
  }
  return d;
}

export async function discardImportDraft(kind: ImportDraftKind): Promise<void> {
  await db.importDrafts.delete(kind);
}

/** Removes drafts older than 7 days (app start). Returns how many were removed. */
export async function pruneImportDrafts(now = new Date()): Promise<number> {
  const old = (await db.importDrafts.toArray()).filter((d) => expired(d, now)).map((d) => d.kind);
  await db.importDrafts.bulkDelete(old);
  return old.length;
}

/** Pictures of a draft as files again (IndexedDB may hand back plain blobs). */
export function draftFiles(d: ImportDraft): File[] {
  return d.images.map((b, i) => (b instanceof File ? b : new File([b], `screenshot-${i + 1}`, { type: b.type || 'image/png' })));
}

const SAVE_DELAY_MS = 300;

/**
 * Keeps the draft of one import page in step with the page:
 * - once on mount, a stored draft is handed to `onRestore`, unless `accept` turns it down because the page
 *   starts with something new (e.g. another shared link); then the old draft is removed;
 * - afterwards each change is stored shortly after, and right away when the page is hidden or closed;
 * - `discard()` removes it and stops writing until the page picks new pictures.
 */
export function useImportDraft(
  kind: ImportDraftKind,
  content: DraftContent,
  { onRestore, accept }: { onRestore: (d: ImportDraft) => void; accept?: (d: ImportDraft) => boolean },
): { ready: boolean; restored?: ImportDraft; discard: () => Promise<void>; dismiss: () => void } {
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState<ImportDraft>();
  const restore = useRef(onRestore);
  restore.current = onRestore;
  const accepts = useRef(accept);
  accepts.current = accept;
  const latest = useRef(content);
  latest.current = content;
  const frozen = useRef(false);
  /** The restored content is what is stored already: no write (and no new 7-day period) for it. */
  const skipFirst = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let live = true;
    void (async () => {
      let d = await loadImportDraft(kind).catch(() => undefined);
      if (d && accepts.current && !accepts.current(d)) {
        await discardImportDraft(kind).catch(() => undefined);
        d = undefined;
      }
      if (!live) return;
      if (d) {
        skipFirst.current = true;
        restore.current(d);
        setRestored(d);
      }
      setReady(true);
    })();
    return () => {
      live = false;
    };
    // once per page (callbacks are read through refs)
  }, [kind]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (frozen.current) return;
    void saveImportDraft(kind, latest.current).catch(() => undefined);
  }, [kind]);

  const { url, images, step, replaceId } = content;
  useEffect(() => {
    if (!ready) return;
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    if (frozen.current) {
      if (images.length === 0) return;
      frozen.current = false;
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  }, [ready, url, images, step, replaceId, flush]);

  useEffect(() => {
    if (!ready) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden' && timer.current !== undefined) flush();
    };
    const onPageHide = () => timer.current !== undefined && flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      if (timer.current !== undefined) flush();
    };
  }, [ready, flush]);

  const discard = useCallback(async () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    frozen.current = true;
    setRestored(undefined);
    await discardImportDraft(kind).catch(() => undefined);
  }, [kind]);

  const dismiss = useCallback(() => setRestored(undefined), []);

  return { ready, ...(restored ? { restored } : {}), discard, dismiss };
}
