import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Check, Crop, Pencil, Trash2 } from 'lucide-react';
import { t } from '../i18n';
import { cropImage, type CropRect } from '../services/ocr';
import {
  fit,
  frameAround,
  RATIO,
  resizeFrom,
  type Corner,
} from '../services/import-lib/crop-frame';
import { Button } from './Button';
import { Chip } from './Chip';
import { cx } from './cx';

export interface PickedImage {
  id: string;
  file: File;
  url: string;
}

export interface CropToolHandle {
  /**
   * Takes over a frame that was placed but not yet applied (so "Rezept anlegen" / "Fertig" does not lose it).
   * Resolves to the recipe photo that is now chosen, or undefined.
   */
  applyPending(): Promise<Blob | undefined>;
}

/**
 * Cut the dish photo out of one of the images. The image is shown in full width inside the page
 * (no scroll area of its own, so swiping on it scrolls the page). A tap places a frame; the frame is
 * moved by dragging it and resized at its corners – only the frame and its corners take the gesture.
 * "Ausschnitt übernehmen" makes the cut-out the recipe photo; a preview with "Ändern" and "Entfernen"
 * shows what is chosen.
 */
type Drag = {
  mode: 'move' | Corner;
  startX: number;
  startY: number;
  rect: CropRect;
  w: number;
  h: number;
};

/** Texts of the crop tool that another use (the profile picture) can replace. */
export type CropToolLabels = Pick<
  typeof t.import.screenshot,
  'cropTitle' | 'cropHint' | 'cropArea' | 'cropNone'
>;

const sameRect = (a: CropRect | undefined, b: CropRect | undefined) =>
  !!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

export function CropTool({
  images,
  value,
  onChange,
  ref,
  ratio = RATIO,
  frameOnly = false,
  chooseRatio = false,
  labels,
}: {
  images: PickedImage[];
  value: Blob | undefined;
  /** `sourceId`: the image the photo was cut from. */
  onChange: (blob: Blob | undefined, sourceId?: string) => void;
  ref?: Ref<CropToolHandle>;
  /** Width : height of the fixed frame (4:3 for recipe photos, 1 for profile pictures). */
  ratio?: number;
  /**
   * Only the image with its frame: no ratio chips, no "Ausschnitt übernehmen", no preview. A centred
   * frame is placed as soon as the image is loaded; the caller takes the cut-out with `applyPending()`.
   */
  frameOnly?: boolean;
  /** With `frameOnly`: still offer the chips "4:3" / "Frei". */
  chooseRatio?: boolean;
  labels?: Partial<CropToolLabels>;
}) {
  const L = { ...t.import.screenshot, ...labels };
  const [sourceId, setSourceId] = useState(images[0]?.id);
  const [fixedRatio, setFixedRatio] = useState(true);
  const [rect, setRect] = useState<CropRect>();
  /** Frame (and image) of the photo that was applied last. */
  const [applied, setApplied] = useState<{ rect: CropRect; sourceId: string }>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const imgBox = useRef<HTMLDivElement>(null);
  const frameEl = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const tap = useRef<{ x: number; y: number } | undefined>(undefined);
  const source = images.find((i) => i.id === sourceId) ?? images[0];

  useEffect(() => {
    if (!value) {
      setPreviewUrl(undefined);
      return;
    }
    const u = URL.createObjectURL(value);
    setPreviewUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [value]);

  const pending =
    !!rect &&
    !!source &&
    !(value && applied && applied.sourceId === source.id && sameRect(applied.rect, rect));

  async function apply(): Promise<Blob | undefined> {
    if (!rect || !source) return value;
    setBusy(true);
    setFailed(false);
    try {
      const blob = await cropImage(source.file, rect);
      setApplied({ rect, sourceId: source.id });
      onChange(blob, source.id);
      return blob;
    } catch {
      setFailed(true);
      return value;
    } finally {
      setBusy(false);
    }
  }

  useImperativeHandle(ref, () => ({
    applyPending: () => (pending ? apply() : Promise.resolve(value)),
  }));

  function remove() {
    setRect(undefined);
    setApplied(undefined);
    setFailed(false);
    onChange(undefined);
  }

  function change() {
    (frameEl.current ?? imgBox.current)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // --- tap on the image (outside the frame) places a new frame; swiping scrolls the page ---
  function onImageDown(e: React.PointerEvent) {
    tap.current = { x: e.clientX, y: e.clientY };
  }
  function onImageUp(e: React.PointerEvent) {
    const start = tap.current;
    tap.current = undefined;
    if (!start || !imgBox.current || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10)
      return;
    const box = imgBox.current.getBoundingClientRect();
    setRect(
      frameAround(
        (e.clientX - box.left) / box.width,
        (e.clientY - box.top) / box.height,
        box.width,
        box.height,
        fixedRatio,
        ratio,
      ),
    );
    setFailed(false);
  }

  // --- moving / resizing the frame ---
  function onFrameDown(e: React.PointerEvent, mode: Drag['mode']) {
    if (!rect || !imgBox.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = imgBox.current.getBoundingClientRect();
    drag.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      rect,
      w: box.width,
      h: box.height,
    };
  }
  function onFrameMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / d.w;
    const dy = (e.clientY - d.startY) / d.h;
    setRect(
      d.mode === 'move'
        ? fit({ ...d.rect, x: d.rect.x + dx, y: d.rect.y + dy })
        : resizeFrom(d.mode, d.rect, dx, dy, d.w, d.h, fixedRatio, ratio),
    );
  }
  function onFrameUp() {
    drag.current = undefined;
  }

  function switchRatio(fixed: boolean) {
    setFixedRatio(fixed);
    if (!fixed || !rect || !imgBox.current) return;
    // keep centre and width, give the frame the fixed ratio
    const box = imgBox.current.getBoundingClientRect();
    const h = (rect.w * box.width) / ratio / box.height;
    setRect(fit({ x: rect.x, y: rect.y + rect.h / 2 - h / 2, w: rect.w, h }));
  }

  /** frameOnly: a centred frame as soon as the image has its size. */
  function onImageLoad() {
    if (!frameOnly || rect || !imgBox.current) return;
    const box = imgBox.current.getBoundingClientRect();
    if (box.width > 0 && box.height > 0)
      setRect(frameAround(0.5, 0.5, box.width, box.height, true, ratio));
  }

  if (images.length === 0) return null;
  const frameHandlers = {
    onPointerMove: onFrameMove,
    onPointerUp: onFrameUp,
    onPointerCancel: onFrameUp,
  };
  // the apply button sits below the frame, or above it when the frame reaches the bottom of the image
  const buttonBelow = !!rect && rect.y + rect.h < 0.88;
  return (
    <section className="space-y-3" aria-label={L.cropTitle}>
      <div>
        <h2 className="section-title">{L.cropTitle}</h2>
        <p className="meta mt-1">{L.cropHint}</p>
      </div>

      {images.length > 1 && (
        <div
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1"
          role="group"
          aria-label={t.import.screenshot.cropPick}
        >
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              aria-label={t.import.screenshot.imageN.replace('{n}', String(i + 1))}
              aria-pressed={img.id === source?.id}
              onClick={() => {
                setSourceId(img.id);
                setRect(undefined);
              }}
              className={cx(
                'h-16 w-12 shrink-0 overflow-hidden rounded-control border-2',
                img.id === source?.id ? 'border-accent' : 'border-transparent',
              )}
            >
              <img src={img.url} alt="" className="h-full w-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}

      {(!frameOnly || chooseRatio) && (
        <div className="flex gap-2">
          <Chip active={fixedRatio} onClick={() => switchRatio(true)}>
            {t.import.screenshot.cropRatio}
          </Chip>
          <Chip active={!fixedRatio} onClick={() => switchRatio(false)}>
            {t.import.screenshot.cropFree}
          </Chip>
        </div>
      )}

      {source && (
        <div className="overflow-hidden rounded-image bg-surface p-3">
          <div
            ref={imgBox}
            role="img"
            aria-label={L.cropArea}
            data-testid="crop-area"
            className="relative select-none"
            onPointerDown={onImageDown}
            onPointerUp={onImageUp}
            onPointerCancel={() => {
              tap.current = undefined;
            }}
          >
            <img
              src={source.url}
              alt=""
              draggable={false}
              onLoad={onImageLoad}
              className="pointer-events-none block h-auto w-full"
            />
            {rect && (
              <div
                ref={frameEl}
                data-testid="crop-frame"
                className="absolute touch-none border-2 border-accent shadow-[0_0_0_9999px] shadow-black/45"
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.w * 100}%`,
                  height: `${rect.h * 100}%`,
                }}
                onPointerDown={(e) => onFrameDown(e, 'move')}
                {...frameHandlers}
              >
                {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
                  <span
                    key={c}
                    data-corner={c}
                    aria-hidden
                    className={cx(
                      'absolute flex h-11 w-11 touch-none items-center justify-center',
                      c.includes('n') ? '-top-5.5' : '-bottom-5.5',
                      c.includes('w') ? '-left-5.5' : '-right-5.5',
                    )}
                    onPointerDown={(e) => onFrameDown(e, c)}
                    {...frameHandlers}
                  >
                    <span className="h-5 w-5 rounded-full border-2 border-on-accent bg-accent shadow" />
                  </span>
                ))}
              </div>
            )}
            {rect && pending && !frameOnly && (
              <div
                className="absolute z-10 -translate-x-1/2"
                style={{
                  left: `${Math.min(0.75, Math.max(0.25, rect.x + rect.w / 2)) * 100}%`,
                  ...(buttonBelow
                    ? { top: `calc(${(rect.y + rect.h) * 100}% + 1.75rem)` }
                    : { bottom: `calc(${(1 - rect.y) * 100}% + 1.75rem)` }),
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
              >
                <Button
                  icon={Check}
                  disabled={busy}
                  className="whitespace-nowrap shadow-lg"
                  onClick={() => void apply()}
                >
                  {t.import.screenshot.cropApply}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {failed && frameOnly && (
        <p role="alert" className="text-sm text-danger">
          {t.import.screenshot.cropFailed}
        </p>
      )}
      {!frameOnly && (
        <div className="space-y-2" aria-live="polite">
          {value && previewUrl ? (
            <div className="space-y-3 rounded-card bg-accent-soft p-3" data-testid="crop-applied">
              <div className="flex items-center gap-3">
                <img
                  src={previewUrl}
                  alt={t.import.screenshot.cropPreviewAlt}
                  className="h-20 w-28 shrink-0 rounded-control object-cover"
                />
                <span className="min-w-0 flex-1 text-sm font-semibold text-accent-strong">
                  {t.import.screenshot.cropSelected}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={Pencil} onClick={change}>
                  {t.import.screenshot.cropChange}
                </Button>
                <Button variant="ghost" icon={Trash2} onClick={remove}>
                  {t.import.screenshot.cropRemove}
                </Button>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Crop size={18} aria-hidden />
              {L.cropNone}
            </p>
          )}
          {pending && (
            <p className="text-sm font-semibold text-warning">
              {value ? t.import.screenshot.cropPendingChanged : t.import.screenshot.cropPending}
            </p>
          )}
          {failed && (
            <p role="alert" className="text-sm text-danger">
              {t.import.screenshot.cropFailed}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
