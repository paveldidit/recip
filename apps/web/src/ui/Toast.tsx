import { useEffect } from 'react';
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

/** Shows a short message at the bottom (above the navigation). */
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
  const { pathname } = useLocation();
  // A page change takes plain messages along (they covered buttons on the next page).
  // Messages with an action ("Rückgängig") stay; so do those shown just now, e.g. "gelöscht" right before leaving the page.
  useEffect(() => {
    const now = Date.now();
    toastStore.set((list) => list.filter((x) => x.action || now - x.createdAt < 1000));
  }, [pathname]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={cx(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-control px-4 py-3 text-sm font-semibold shadow-lg',
            t.tone === 'error' ? 'bg-danger text-bg' : 'bg-nav text-white',
          )}
        >
          {/* a long name breaks instead of pushing the message off the screen (large text) */}
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t.text}</span>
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
}
