import type { ReactNode } from 'react';

/**
 * Action bar fixed above the floating navigation (detail page, multi-select).
 * `bare` = no navigation below (fullscreen routes).
 */
export function BottomBar({ children, bare }: { children: ReactNode; bare?: boolean }) {
  return (
    <>
      {/* soft fade so scrolling content doesn't show hard under the bar */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/90 to-transparent"
        style={{ height: bare ? 'calc(max(env(safe-area-inset-bottom), 12px) + 5rem)' : 'calc(max(env(safe-area-inset-bottom), 12px) + 9.5rem)' }}
      />
      <div
        className="fixed inset-x-0 z-30 mx-auto flex max-w-2xl items-center gap-3 px-4"
        style={{ bottom: bare ? 'max(env(safe-area-inset-bottom), 12px)' : 'calc(max(env(safe-area-inset-bottom), 12px) + 4.75rem)' }}
      >
        {children}
      </div>
    </>
  );
}
