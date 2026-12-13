import type { ReactNode } from 'react';

/**
 * Action bar fixed above the floating navigation (detail page, multi-select).
 * `bare` = no navigation below (fullscreen routes).
 * Full-width buttons share the row; with large text on a narrow screen they wrap
 * onto their own row instead of running off the screen (U21).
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
      {/* opaque: the fade above is see-through where the buttons sit; without this the list shows between and through them (decision 195) */}
      <div
        className="fixed inset-x-0 z-30 mx-auto flex max-w-2xl bg-bg flex-wrap items-center gap-3 px-4 [&>.w-full]:w-auto! [&>.w-full]:grow"
        style={{ bottom: bare ? 'max(env(safe-area-inset-bottom), 12px)' : 'calc(max(env(safe-area-inset-bottom), 12px) + 80px)' }}
      >
        {children}
      </div>
    </>
  );
}
