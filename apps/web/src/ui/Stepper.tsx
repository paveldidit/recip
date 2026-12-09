import { Minus, Plus } from 'lucide-react';
import { IconButton } from './Button';

export function Stepper({ value, onChange, min = 1, max = 99, label, format }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; format?: (v: number) => string }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-control bg-surface p-1" role="group" aria-label={label}>
      <IconButton icon={Minus} label={`${label} verringern`} size={36} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} />
      <span className="min-w-10 text-center font-bold tabular-nums" aria-live="polite">
        {format ? format(value) : value}
      </span>
      <IconButton icon={Plus} label={`${label} erhöhen`} size={36} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} />
    </div>
  );
}
