import { useState } from 'react';
import { ArrowUpDown, Check } from 'lucide-react';
import type { FilterContext, FilterDefinition, FilterState } from '@recip/shared';
import { filters } from '../../../domain/filters';
import { sorts } from '../../../domain/sorts';
import { fmt, t } from '../../../i18n';
import { Button, Chip, Sheet, cx } from '../../../ui';

const defs = (): FilterDefinition<unknown>[] => filters.list() as unknown as FilterDefinition<unknown>[];

function FilterSheetBody({ def, ctx, value, onChange }: { def: FilterDefinition<unknown>; ctx: FilterContext; value: unknown; onChange: (v: unknown) => void }) {
  if (def.type === 'range' && def.range) {
    const r = def.range;
    const n = typeof value === 'number' && value > 0 ? value : r.max;
    return (
      <div className="py-4">
        <p className="mb-3 text-lg font-bold">{typeof value === 'number' && value > 0 ? fmt(t.recipes.maxTimeValue, { n }) : t.recipes.maxTimeOff}</p>
        <input
          type="range"
          aria-label={def.label}
          min={r.min}
          max={r.max}
          step={r.step}
          value={n}
          onChange={(e) => onChange(Number(e.target.value) >= r.max ? undefined : Number(e.target.value))}
          className="h-11 w-full accent-accent"
        />
        <div className="meta flex justify-between">
          <span>{r.min} {r.unit}</span>
          <span>{t.recipes.maxTimeOff}</span>
        </div>
      </div>
    );
  }
  const options = def.options?.(ctx) ?? [];
  const multi = def.type === 'multi';
  const selected = new Set(multi ? ((value as string[] | undefined) ?? []) : value ? [String(value)] : []);
  return (
    <div className="flex flex-wrap gap-2 py-3">
      {options.length === 0 && <p className="text-muted">{t.recipes.noResults}</p>}
      {options.map((o) => (
        <Chip
          key={o.value}
          active={selected.has(o.value)}
          className="min-h-11"
          onClick={() => {
            if (multi) {
              const next = new Set(selected);
              if (next.has(o.value)) next.delete(o.value);
              else next.add(o.value);
              onChange([...next]);
            } else onChange(selected.has(o.value) ? undefined : o.value);
          }}
        >
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

/** Horizontally scrolling filter chips generated from the filter registry + sort selection. */
export function FilterBar({
  ctx,
  state,
  onChange,
  sortId,
  onSort,
}: {
  ctx: FilterContext;
  state: FilterState;
  onChange: (id: string, value: unknown) => void;
  sortId: string;
  onSort: (id: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const openDef = defs().find((d) => d.id === open);
  const sort = sorts.get(sortId) ?? sorts.list()[0];

  return (
    <>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-1" role="group" aria-label={t.filters.title}>
        <Chip className="min-h-11" onClick={() => setOpen('sort')} aria-haspopup="dialog">
          <ArrowUpDown size={15} aria-hidden />
          {sort?.label}
        </Chip>
        {defs().map((def) => {
          const value = state[def.id];
          const active = def.isActive(value);
          return (
            <Chip
              key={def.id}
              active={active}
              className="min-h-11"
              aria-haspopup={def.type === 'toggle' ? undefined : 'dialog'}
              onClick={() => (def.type === 'toggle' ? onChange(def.id, active ? undefined : true) : setOpen(def.id))}
            >
              {active ? def.chipLabel(value, ctx) : def.label}
            </Chip>
          );
        })}
      </div>

      <Sheet
        open={open === 'sort'}
        onClose={() => setOpen(null)}
        title={t.sorts.title}
      >
        <ul className="pb-2">
          {sorts.list().map((s) => (
            <li key={s.id}>
              <button
                type="button"
                role="radio"
                aria-checked={s.id === sortId}
                className={cx('flex min-h-12 w-full items-center justify-between text-left font-semibold', s.id === sortId && 'text-accent-strong')}
                onClick={() => {
                  onSort(s.id);
                  setOpen(null);
                }}
              >
                {s.label}
                {s.id === sortId && <Check size={20} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={!!openDef}
        onClose={() => setOpen(null)}
        title={openDef?.label ?? t.filters.title}
        footer={
          <div className="flex gap-2 pb-1">
            <Button variant="secondary" block onClick={() => openDef && onChange(openDef.id, undefined)}>
              {t.filters.reset}
            </Button>
            <Button block onClick={() => setOpen(null)}>
              {t.common.done}
            </Button>
          </div>
        }
      >
        {openDef && <FilterSheetBody def={openDef} ctx={ctx} value={state[openDef.id]} onChange={(v) => onChange(openDef.id, v)} />}
      </Sheet>
    </>
  );
}
