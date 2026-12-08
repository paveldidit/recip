import type { ReactNode } from 'react';

/**
 * Action bar fixed above the floating navigation (detail page, multi-select).
 * `bare` = no navigation below (fullscreen routes).
 */
export function BottomBar({ children, bare }: { children: ReactNode; bare?: boolean }) {
  return (
    <div
      className="fixed inset-x-0 z-30 mx-auto flex max-w-2xl items-center gap-3 px-4"
      style={{ bottom: bare ? 'max(env(safe-area-inset-bottom), 12px)' : 'calc(max(env(safe-area-inset-bottom), 12px) + 4.75rem)' }}
    >
      {children}
    </div>
  );
}
