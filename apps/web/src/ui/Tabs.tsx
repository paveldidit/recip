import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from './cx';

export interface TabItem {
  id: string;
  name: string;
  count: number;
  /** Name for screen readers, with the count in words. */
  label: string;
}

export const tabDomId = (idPrefix: string, id: string) => `${idPrefix}-tab-${id}`;

/**
 * Row of tabs with a count (shops on the shopping list, meal types on the start page). Scrolls
 * sideways; only a tap changes the tab. `active` usually holds one id; several are possible when
 * the choice comes from a multi-select filter (decision 261).
 */
export function Tabs({
  idPrefix,
  label,
  tabs,
  active,
  onSelect,
  className,
  children,
}: {
  idPrefix: string;
  label: string;
  tabs: TabItem[];
  active: readonly string[];
  onSelect: (id: string) => void;
  className?: string;
  /** Extra buttons after the tabs. */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const activeKey = active.join('|');
  useEffect(() => {
    // keep the open tab in view, e.g. after a restart with a tab far right
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeKey]);
  return (
    <div className={cx('-mx-5 flex items-center gap-2 overflow-x-auto px-5 py-0.5 [scrollbar-width:none]', className)} ref={ref}>
      <div role="tablist" aria-label={label} aria-multiselectable={active.length > 1 || undefined} className="flex shrink-0 gap-2">
        {tabs.map((x) => {
          const on = active.includes(x.id);
          return (
            <button
              key={x.id}
              id={tabDomId(idPrefix, x.id)}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={x.label}
              onClick={() => onSelect(x.id)}
              className={cx(
                'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-chip border px-3 text-sm font-semibold whitespace-nowrap transition',
                on ? 'border-accent bg-accent-soft text-accent-strong' : 'border-border bg-bg text-text',
              )}
            >
              <span>{x.name}</span>
              <span className={cx('tabular-nums', on ? 'text-accent-strong' : 'text-muted')}>{x.count}</span>
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}
