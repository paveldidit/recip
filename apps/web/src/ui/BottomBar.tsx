import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Bottom padding of {@link Page} (`pb-28`): the placeholder only adds what is missing on top of it. */
const PAGE_PADDING = '7rem';
/** Room between the end of the content and the top edge of the bar (the fade reaches about this far above it). */
const GAP = 24;
const SAFE = 'max(env(safe-area-inset-bottom), 12px)';

/**
 * Action bar fixed above the floating navigation (detail page, multi-select).
 * `bare` = no navigation below (fullscreen routes).
 * Full-width buttons share the row; with large text on a narrow screen they wrap
 * onto their own row instead of running off the screen (U21).
 *
 * Renders an invisible placeholder in the flow as tall as the bar (measured, the bar can wrap onto two rows),
 * so the end of the page can be scrolled above it (F19). Meant to sit at the end of a {@link Page}.
 */
export function BottomBar({ children, bare }: { children: ReactNode; bare?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const bottom = bare ? SAFE : `calc(${SAFE} + 80px)`;
  return (
    <>
      <div aria-hidden data-bottom-bar-spacer className="pointer-events-none" style={{ height: `max(0px, calc(${bottom} + ${height + GAP}px - ${PAGE_PADDING}))` }} />
      {/* soft fade so scrolling content doesn't show hard under the bar */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/90 to-transparent"
        style={{ height: bare ? `calc(${SAFE} + 5rem)` : `calc(${SAFE} + 9.5rem)` }}
      />
      {/* opaque: the fade above is see-through where the buttons sit; without this the list shows between and through them (decision 195) */}
      <div
        ref={bar}
        data-bottom-bar
        // gap and padding stay at their pixel size with large text, so the buttons keep the room (decision 247)
        className="fixed inset-x-0 z-30 mx-auto flex max-w-2xl bg-bg flex-wrap items-center gap-[min(0.75rem,12px)] px-[min(1rem,16px)] [&>.w-full]:w-auto! [&>.w-full]:grow"
        style={{ bottom }}
      >
        {children}
      </div>
    </>
  );
}
