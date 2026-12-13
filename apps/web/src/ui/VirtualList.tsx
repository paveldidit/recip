import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface VirtualListProps<T> {
  items: T[];
  /** Number of items per row (1 = list, 2 = grid). */
  columns?: number;
  /** Fixed height of one row in px (without the gap), may depend on the container width. */
  rowHeight: number | ((width: number) => number);
  /** Vertical gap between rows in px. */
  gap?: number;
  /** Horizontal gap between columns in px. */
  columnGap?: number;
  overscan?: number;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  className?: string;
}

/**
 * Windowed list for the page scroll (window scroll, fixed row heights).
 * Only the visible rows (+ overscan) are mounted, so 1000+ recipes stay fluid.
 */
export function VirtualList<T>({ items, columns = 1, rowHeight, gap = 0, columnGap = 12, overscan = 4, getKey, renderItem, className }: VirtualListProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState({ start: 0, end: 20 });
  const given = typeof rowHeight === 'function' ? rowHeight(width || 320) : rowHeight;
  // Large system text makes rows taller than the given height (U21): measured content height, per given height.
  const [measured, setMeasured] = useState<{ given: number; height: number }>({ given, height: 0 });
  const rh = measured.given === given ? Math.max(given, measured.height) : given;
  const step = rh + gap;
  const body = useRef<HTMLDivElement>(null);
  const rowCount = Math.ceil(items.length / columns);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    const first = Math.floor(-top / step) - overscan;
    const last = Math.ceil((-top + window.innerHeight) / step) + overscan;
    const start = Math.max(0, first);
    const end = Math.min(rowCount, Math.max(start + 1, last));
    setRange((r) => (r.start === start && r.end === end ? r : { start, end }));
  }, [step, overscan, rowCount]);

  useLayoutEffect(() => {
    if (ref.current) setWidth(ref.current.clientWidth);
  }, []);

  // the tallest rendered item; scrollHeight is the content height when it overflows the fixed row height
  useLayoutEffect(() => {
    const cells = body.current?.querySelectorAll<HTMLElement>(':scope > div > div > *');
    if (!cells?.length) return;
    let max = 0;
    for (const c of cells) max = Math.max(max, Math.ceil(c.scrollHeight));
    setMeasured((m) => (m.given === given && m.height >= max ? m : { given, height: m.given === given ? Math.max(m.height, max) : max }));
  }, [given, items, range, columns]);

  useEffect(() => {
    update();
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      if (ref.current) setWidth(ref.current.clientWidth);
      onScroll();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [update]);

  const rows: ReactNode[] = [];
  for (let r = range.start; r < Math.min(range.end, rowCount); r++) {
    const slice = items.slice(r * columns, r * columns + columns);
    rows.push(
      <div
        key={slice.map(getKey).join('|')}
        className="grid"
        style={{ height: rh, marginBottom: gap, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap }}
      >
        {slice.map((item) => (
          <div key={getKey(item)} className="min-w-0">
            {renderItem(item)}
          </div>
        ))}
      </div>,
    );
  }

  return (
    <div ref={ref} className={className} style={{ height: Math.max(0, rowCount * step - gap), position: 'relative' }}>
      <div ref={body} style={{ position: 'absolute', top: range.start * step, left: 0, right: 0 }}>{rows}</div>
    </div>
  );
}
