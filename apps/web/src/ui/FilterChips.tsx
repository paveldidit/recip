import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { FilterContext, FilterDefinition } from '@recip/shared';
import { filters } from '../domain/filters';
import { t } from '../i18n';
import { resetFilters, setFilter, useFilterContext, useFilterState } from '../services/filter-state';
import { Button } from './Button';
import { Chip } from './Chip';
import { FilterOptions } from './FilterControl';
import { Toggle } from './Field';
import { Sheet } from './Sheet';
import { cx } from './cx';

type AnyFilter = FilterDefinition<unknown>;
const allFilters = (): AnyFilter[] => filters.list() as unknown as AnyFilter[];

/** Value that "clears" a filter of the given type. */
const clearedValue = (f: AnyFilter): unknown => (f.type === 'multi' ? [] : f.type === 'toggle' ? false : undefined);

/**
 * Compact filter row driven by the filter registry and the shared filter store:
 * a "Filter" button (opens a sheet with every registered filter) followed by
 * removable chips for the active filters. Generic – reusable by the recipe list.
 */
export function FilterChips({ className }: { className?: string }) {
  const { filters: state } = useFilterState();
  const ctx = useFilterContext();
  const [open, setOpen] = useState(false);
  const active = allFilters().filter((f) => f.isActive(state[f.id]));

  return (
    <div className={cx('-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-1 no-scrollbar', className)}>
      <Chip
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-pressed={undefined}
        className={active.length > 0 ? 'border-accent bg-accent-soft text-accent-strong' : undefined}
      >
        <SlidersHorizontal size={15} strokeWidth={2.5} aria-hidden />
        {t.filters.title}
        {active.length > 0 && <span className="tabular-nums">· {active.length}</span>}
      </Chip>
      {ctx &&
        active.map((f) => (
          <Chip key={f.id} active removable aria-label={`${f.label}: ${f.chipLabel(state[f.id], ctx)}`} onClick={() => setFilter(f.id, clearedValue(f))}>
            {f.chipLabel(state[f.id], ctx)}
          </Chip>
        ))}
      {ctx && <FilterSheet open={open} onClose={() => setOpen(false)} ctx={ctx} />}
    </div>
  );
}

function FilterSheet({ open, onClose, ctx }: { open: boolean; onClose: () => void; ctx: FilterContext }) {
  const { filters: state } = useFilterState();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.filters.title}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" block onClick={resetFilters}>
            {t.filters.reset}
          </Button>
          <Button block onClick={onClose}>
            {t.common.done}
          </Button>
        </div>
      }
    >
      <div className="divide-y divide-divider">
        {allFilters().map((f) => (
          <div key={f.id} className="py-3">
            <FilterControl def={f} value={state[f.id]} ctx={ctx} />
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function FilterControl({ def, value, ctx }: { def: AnyFilter; value: unknown; ctx: FilterContext }) {
  if (def.type === 'toggle') {
    return <Toggle label={def.label} checked={value === true} onChange={(v) => setFilter(def.id, v)} />;
  }
  return (
    <div>
      <span className="mb-2 block text-sm font-semibold">{def.label}</span>
      <FilterOptions def={def} ctx={ctx} value={value} onChange={(v) => setFilter(def.id, v)} />
    </div>
  );
}
