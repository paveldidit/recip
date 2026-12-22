import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { createStore } from '../services/store';
import { cx } from './cx';

interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'error';
  action?: { label: string; onClick: () => void };
  createdAt: number;
}

const toastStore = createStore<ToastItem[]>([]);
let seq = 0;

/** Place for messages inside an open sheet (`Sheet` with `toasts`), or null: then they stand above the navigation. */
const slotStore = createStore<{ el: HTMLElement | null }>({ el: null });
export const toastSlotRef = (el: HTMLElement | null) => slotStore.set(() => ({ el }));

/** Shows a short message at the bottom (above the navigation, or at the end of an open sheet with `toasts`). */
export function toast(text: string, opts: { tone?: 'info' | 'error'; action?: ToastItem['action']; durationMs?: number } = {}) {
  const id = ++seq;
  toastStore.set((list) => [...list, { id, text, tone: opts.tone ?? 'info', createdAt: Date.now(), ...(opts.action ? { action: opts.action } : {}) }]);
  if (opts.durationMs !== 0) setTimeout(() => dismissToast(id), opts.durationMs ?? 3500);
  return id;
}

export function dismissToast(id: number) {
  toastStore.set((list) => list.filter((t) => t.id !== id));
}

export function ToastHost() {
  const items = toastStore.use();
  const { el: slot } = slotStore.use();
  const { pathname } = useLocation();
  // A page change takes plain messages along (they covered buttons on the next page).
  // Messages with an action ("Rückgängig") stay; so do those shown just now, e.g. "gelöscht" right before leaving the page.
  useEffect(() => {
    const now = Date.now();
    toastStore.set((list) => list.filter((x) => x.action || now - x.createdAt < 1000));
  }, [pathname]);
  const list = (
    <div
      className={cx(
        'flex flex-col items-center gap-2',
        slot ? items.length > 0 && 'px-5 pt-1 pb-4' : 'pointer-events-none fixed inset-x-0 bottom-24 z-50 px-4',
      )}
      aria-live="polite"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={cx(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-control px-4 py-3 text-sm font-semibold shadow-lg',
            // in a sheet the button goes below the text when large text leaves too little room beside it
            slot && 'flex-wrap justify-end gap-y-1',
            t.tone === 'error' ? 'bg-danger text-bg' : 'bg-nav text-white',
          )}
        >
          {/* a long name breaks instead of pushing the message off the screen (large text) */}
          <span className={cx('min-w-0 [overflow-wrap:anywhere]', slot ? 'grow basis-32' : 'flex-1')}>{t.text}</span>
          {t.action && (
            <button
              type="button"
              className="min-h-11 rounded-chip px-2 font-bold text-white underline"
              onClick={() => {
                t.action!.onClick();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
  // an open sheet is modal: it covers and blocks everything outside, so its messages have to stand inside
  return slot ? createPortal(list, slot) : list;
}
