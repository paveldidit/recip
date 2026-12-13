import { useEffect, useRef } from 'react';
import { CopyCheck } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import { Button } from '../../../ui';

/**
 * "Schon in deinen Rezepten" (decision 196): the recipe is already finished in the recipes.
 * Shown at the top of the page, before any text recognition, with only two ways on:
 * "Überschreiben" replaces it (same id, decision 197) and "Verwerfen" stops the import.
 */
export function DuplicateWarning({ title, busy, onOverwrite, onDiscard }: { title: string; busy?: boolean; onOverwrite: () => void; onDiscard: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={ref} role="alert" aria-labelledby="duplicate-title" className="mt-4 scroll-mt-24 rounded-card border border-warning bg-warning-soft p-4">
      <p id="duplicate-title" className="flex items-center gap-2 font-bold text-warning">
        <CopyCheck size={20} className="shrink-0" aria-hidden />
        {t.import.duplicate.title}
      </p>
      <p className="mt-1 text-[0.95rem] text-text">{fmt(t.import.duplicate.text, { title })}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="danger" disabled={busy} onClick={onOverwrite}>
          {t.import.duplicate.overwrite}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onDiscard}>
          {t.import.duplicate.discard}
        </Button>
      </div>
    </div>
  );
}
