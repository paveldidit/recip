import { useState } from 'react';
import { ArrowUpDown, Check } from 'lucide-react';
import type { FilterContext, FilterDefinition, FilterState } from '@recip/shared';
import { filters } from '../../../domain/filters';
import { sorts } from '../../../domain/sorts';
import { t } from '../../../i18n';
import { Button, Chip, Sheet, cx } from '../../../ui';
import { FilterOptions } from '../../../ui/FilterControl';

const defs = (): FilterDefinition<unknown>[] => filters.list() as unknown as FilterDefinition<unknown>[];

/** Horizontally scrolling filter chips generated from the filter registry + sort selection. */
export function FilterBar({
  ctx,
  state,
  onChange,
  sortId,
  onSort,
  hiddenId,
}: {
  ctx: FilterContext;
  state: FilterState;
  onChange: (id: string, value: unknown) => void;
  sortId: string;
  onSort: (id: string) => void;
  /** Filter shown elsewhere on the page. */
  hiddenId?: string;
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
        {/* active filters first, so they stay in view instead of sitting off-screen to the right */}
        {defs().filter((d) => d.id !== hiddenId).sort((a, b) => Number(b.isActive(state[b.id])) - Number(a.isActive(state[a.id]))).map((def) => {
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
        {openDef && (
          <div className="py-3">
            <FilterOptions def={openDef} ctx={ctx} value={state[openDef.id]} onChange={(v) => onChange(openDef.id, v)} />
          </div>
        )}
      </Sheet>
    </>
  );
}
