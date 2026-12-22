import { useState } from 'react';
import { ChevronDown, Crop, Image as ImageIcon, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import type { StepImage } from '@recip/shared';
import { fmt, t } from '../../../i18n';
import { IconButton, StepPhoto, cx } from '../../../ui';
import { Select } from '../../../ui/Select';

/**
 * Editor part for step photos: one row per step (add, replace, remove) and the photos whose step
 * was deleted or rewritten (assign to another step or remove). The steps themselves are edited
 * in the text field above; RecipeEditPage moves the photos along (realignment, decision 140).
 */
export function StepPhotosEditor({
  steps,
  photos,
  orphans,
  busy,
  onChoose,
  onCrop,
  onRemove,
  onAssignOrphan,
  onRemoveOrphan,
}: {
  steps: string[];
  photos: StepImage[];
  orphans: StepImage[];
  busy: boolean;
  /** Add or replace the photo of a step: the editor asks for the source (camera, gallery, clipboard). */
  onChoose: (step: number) => void;
  /** Cut the existing photo of a step again. */
  onCrop: (step: number) => void;
  onRemove: (step: number) => void;
  onAssignOrphan: (index: number, step: number) => void;
  onRemoveOrphan: (index: number) => void;
}) {
  const [open, setOpen] = useState(photos.length > 0 || orphans.length > 0);
  const byStep = new Map(photos.map((p) => [p.step, p]));
  const count = photos.length + orphans.length;
  const expanded = open || orphans.length > 0;

  return (
    <div className="mt-4 rounded-card bg-surface">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left font-semibold"
      >
        <span className="min-w-0 flex-1">
          {t.recipes.stepPhotos}
          {count > 0 && <span className="meta ml-1.5 font-normal">({count})</span>}
        </span>
        <ChevronDown
          size={20}
          aria-hidden
          className={cx('shrink-0 text-muted transition', expanded && 'rotate-180')}
        />
      </button>
      {expanded && (
        <div className="px-4 pb-4">
          <p className="meta mb-3">{t.recipes.stepPhotosHint}</p>
          {steps.length === 0 && <p className="text-muted">{t.recipes.stepPhotosNoSteps}</p>}
          <ol className="space-y-2">
            {steps.map((text, i) => {
              const photo = byStep.get(i);
              return (
                // with a photo the three buttons always stand below the text, otherwise it has hardly any room (decision 276);
                // with large text it also moves below the photo
                <li key={i} className="flex flex-wrap items-center gap-3 rounded-control bg-bg p-2">
                  {photo ? (
                    <StepPhoto photo={photo} lazy className="h-12 w-16 shrink-0 rounded-chip" />
                  ) : (
                    <span
                      className="flex h-12 w-16 shrink-0 items-center justify-center rounded-chip bg-surface text-muted"
                      aria-hidden
                    >
                      <ImageIcon size={20} strokeWidth={1.5} />
                    </span>
                  )}
                  <span className={cx('line-clamp-2 min-w-0 text-sm', photo ? 'flex-[1_1_6rem] break-words' : 'flex-1')}>
                    <span className="font-bold">{fmt('{n}. ', { n: i + 1 })}</span>
                    {text}
                  </span>
                  {photo ? (
                    <span className="flex w-full items-center justify-end gap-[min(0.75rem,12px)]">
                      <IconButton
                        icon={RefreshCw}
                        label={fmt(t.recipes.stepPhotoReplace, { n: i + 1 })}
                        disabled={busy}
                        onClick={() => onChoose(i)}
                      />
                      <IconButton
                        icon={Crop}
                        label={fmt(t.recipes.stepPhotoCrop, { n: i + 1 })}
                        disabled={busy}
                        onClick={() => onCrop(i)}
                      />
                      <IconButton
                        icon={Trash2}
                        label={fmt(t.recipes.stepPhotoRemove, { n: i + 1 })}
                        disabled={busy}
                        onClick={() => onRemove(i)}
                      />
                    </span>
                  ) : (
                    <IconButton
                      icon={ImagePlus}
                      label={fmt(t.recipes.stepPhotoAdd, { n: i + 1 })}
                      disabled={busy}
                      onClick={() => onChoose(i)}
                    />
                  )}
                </li>
              );
            })}
          </ol>
          {orphans.length > 0 && (
            <div className="mt-4 rounded-control bg-warning-soft p-3" role="note">
              <p className="text-sm text-warning">{t.recipes.stepPhotosOrphaned}</p>
              <ul className="mt-3 space-y-2">
                {orphans.map((o, i) => (
                  <li key={o.image} className="flex items-center gap-3">
                    <StepPhoto photo={o} className="h-12 w-16 shrink-0 rounded-chip" />
                    <div className="min-w-0 flex-1">
                      <Select
                        aria-label={t.recipes.stepPhotoAssign}
                        value=""
                        onChange={(e) => {
                          const step = Number(e.target.value);
                          if (e.target.value !== '' && Number.isInteger(step))
                            onAssignOrphan(i, step);
                        }}
                      >
                        <option value="">{t.recipes.stepPhotoAssign}</option>
                        {steps.map((_, s) =>
                          byStep.has(s) ? null : (
                            <option key={s} value={s}>
                              {fmt(t.recipes.stepPhotoStep, { n: s + 1 })}
                            </option>
                          ),
                        )}
                      </Select>
                    </div>
                    <IconButton
                      icon={Trash2}
                      label={t.recipes.stepPhotoRemoveOrphan}
                      onClick={() => onRemoveOrphan(i)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
