import { useState } from 'react';
import { Lock } from 'lucide-react';
import { fmt, plural, t } from '../../../i18n';
import type { ClassifiedLine, LineKind } from '../../../services/import-lib/classify-lines';
import { Badge, Chip } from '../../../ui';
import { cx } from '../../../ui/cx';

const allKinds: LineKind[] = ['title', 'ingredient', 'step', 'ignore'];
const kindStyle: Record<LineKind, string> = {
  title: 'bg-highlight text-on-highlight',
  ingredient: 'bg-accent-soft text-accent-strong',
  step: 'bg-surface text-text',
  ignore: 'bg-bg text-muted',
};

/**
 * "Zeilen zuordnen": every recognised line with its kind; a tap opens the kinds to switch to.
 * Used by the screenshot import and by the link import with screenshots (decision 178), where
 * `lockedSteps` lists the steps of the link above the lines: grey, with a lock, not changeable.
 * Lines in `inLink` belong to a step that is already in the recipe: grey with "Im Link" instead of
 * their kind (decision 218); a tap still opens the kinds.
 */
export function LineAssignment({
  lines,
  onKind,
  hint = t.import.screenshot.assignHint,
  lockedSteps,
  kinds = allKinds,
  inLink,
}: {
  lines: ClassifiedLine[];
  onKind: (index: number, kind: LineKind) => void;
  hint?: string;
  lockedSteps?: readonly string[];
  /** Kinds offered for a line (link import: only steps or ignore). */
  kinds?: readonly LineKind[];
  /** Indices of step lines whose step is already in the recipe (link import with screenshots). */
  inLink?: ReadonlySet<number>;
}) {
  const [open, setOpen] = useState<number>();
  const uncertain = lines.filter((l) => l.uncertain).length;
  return (
    <section>
      <h2 className="section-title">{t.import.screenshot.assignTitle}</h2>
      <p className="meta mb-2">{hint}</p>
      {uncertain > 0 && (
        <p role="note" className="mb-3 rounded-control bg-warning-soft p-3 text-sm text-warning">
          {plural(t.import.screenshot.uncertainHint, uncertain)}
        </p>
      )}
      {lockedSteps && lockedSteps.length > 0 && (
        <ul className="mb-1.5 space-y-1.5" aria-label={t.import.url.shots.lockedLabel}>
          {lockedSteps.map((text, i) => (
            <li key={i} className="flex min-h-11 items-center gap-2 rounded-control bg-bg px-3 py-2 text-muted">
              <span className="flex shrink-0 items-center gap-1 rounded-chip bg-surface px-2 py-0.5 text-xs font-bold">
                <Lock size={12} aria-hidden />
                {t.import.url.shots.fromLink}
              </span>
              <span className="min-w-0 flex-1 text-[0.95rem] break-words">{text}</span>
            </li>
          ))}
        </ul>
      )}
      <ul className="space-y-1.5">
        {lines.map((line, i) => {
          const linked = line.kind === 'step' && !!inLink?.has(i);
          return (
            <li key={i} className={cx('rounded-control', linked ? 'bg-bg text-muted' : 'bg-surface')}>
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? undefined : i)}
                className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left"
              >
                {linked ? (
                  <span className="shrink-0 rounded-chip bg-surface px-2 py-0.5 text-xs font-bold">{t.import.url.shots.inLink}</span>
                ) : (
                  <span className={cx('shrink-0 rounded-chip px-2 py-0.5 text-xs font-bold', kindStyle[line.kind])}>{t.import.screenshot.kind[line.kind]}</span>
                )}
                <span className={cx('min-w-0 flex-1 text-[0.95rem] break-words', line.kind === 'ignore' && 'text-muted line-through')}>{line.text}</span>
                {line.uncertain && line.kind === 'ingredient' && <Badge tone="warning">{t.import.screenshot.uncertain}</Badge>}
                {line.textUncertain && line.kind === 'title' && <Badge tone="warning">{t.import.screenshot.textUncertain}</Badge>}
              </button>
              {open === i && (
                <div className="flex flex-wrap gap-2 px-3 pb-3" role="group" aria-label={t.import.screenshot.assignTitle}>
                  {kinds.map((k) => (
                    <Chip
                      key={k}
                      active={line.kind === k && !linked}
                      aria-label={fmt(t.import.screenshot.setKind, { kind: t.import.screenshot.kind[k] })}
                      onClick={() => {
                        onKind(i, k);
                        setOpen(undefined);
                      }}
                    >
                      {t.import.screenshot.kind[k]}
                    </Chip>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
