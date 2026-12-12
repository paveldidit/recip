import type { FilterContext, FilterDefinition } from '@recip/shared';
import { fmt, t } from '../i18n';
import { Chip } from './Chip';

type AnyFilter = FilterDefinition<unknown>;

/**
 * The control for one registered filter (option chips or range slider).
 * Shared by the home filter bar (one sheet per filter) and the compact
 * FilterChips sheet on Zufall / „Was muss weg?“. Toggle filters have no
 * control here – both callers render them as a chip or switch themselves.
 */
export function FilterOptions({ def, ctx, value, onChange }: { def: AnyFilter; ctx: FilterContext; value: unknown; onChange: (v: unknown) => void }) {
  if (def.type === 'range' && def.range) {
    const { min, max, step, unit, presets = [] } = def.range;
    const current = typeof value === 'number' && value > 0 ? value : undefined;
    return (
      <div>
        {presets.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t.filters.quickChoice}>
            {presets.map((p) => (
              <Chip key={p} active={current === p} onClick={() => onChange(current === p ? undefined : p)}>
                {fmt(t.filters.rangePreset, { n: p, unit })}
              </Chip>
            ))}
          </div>
        )}
        <p className="mb-1 font-bold">{current ? fmt(t.filters.rangeMax, { n: current, unit }) : t.filters.any}</p>
        <input
          type="range"
          aria-label={def.label}
          min={min}
          max={max}
          step={step}
          value={current ?? max}
          onChange={(e) => {
            const n = Number(e.target.value);
            onChange(n >= max ? undefined : n);
          }}
          className="h-11 w-full accent-accent"
        />
        <div className="meta flex justify-between">
          <span>
            {min} {unit}
          </span>
          <span>{t.filters.any}</span>
        </div>
      </div>
    );
  }
  const options = def.options?.(ctx) ?? [];
  const multi = def.type === 'multi';
  const selected = multi ? ((value as string[] | undefined) ?? []) : value === undefined ? [] : [String(value)];
  if (options.length === 0) return <p className="text-muted">{t.filters.noOptions}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <Chip
            key={o.value}
            active={on}
            className="min-h-11"
            onClick={() => {
              if (multi) onChange(on ? selected.filter((x) => x !== o.value) : [...selected, o.value]);
              else onChange(on ? undefined : o.value);
            }}
          >
            {o.label}
          </Chip>
        );
      })}
    </div>
  );
}
