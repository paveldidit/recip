import { useEffect, useRef, useState } from 'react';
import { Crop, Trash2 } from 'lucide-react';
import { t } from '../../../i18n';
import { cropImage, type CropRect } from '../../../services/ocr';
import { Button, Chip, IconButton } from '../../../ui';
import { cx } from '../../../ui/cx';

export interface PickedImage {
  id: string;
  file: File;
  url: string;
}

const RATIO = 4 / 3;
const MIN = 0.04;

/**
 * Drag a rectangle on one of the screenshots to cut out the dish photo.
 * Pointer events work for touch and mouse; the frame is free or fixed 4:3.
 */
export function CropTool({
  images,
  value,
  onChange,
}: {
  images: PickedImage[];
  value: Blob | undefined;
  /** `sourceId`: the screenshot the photo was cut from. */
  onChange: (blob: Blob | undefined, sourceId?: string) => void;
}) {
  const [sourceId, setSourceId] = useState(images[0]?.id);
  const [fixedRatio, setFixedRatio] = useState(false);
  const [rect, setRect] = useState<CropRect>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const surface = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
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

  function point(e: React.PointerEvent): { x: number; y: number } {
    const box = surface.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)),
    };
  }

  function frame(a: { x: number; y: number }, b: { x: number; y: number }): CropRect {
    const box = surface.current!.getBoundingClientRect();
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    if (fixedRatio) {
      // keep width/height = 4:3 in pixels
      const hFromW = (Math.abs(dx) * box.width) / RATIO / box.height;
      dy = Math.sign(dy || 1) * hFromW;
      if (a.y + dy > 1 || a.y + dy < 0) {
        const maxH = dy > 0 ? 1 - a.y : a.y;
        dy = Math.sign(dy) * maxH;
        dx = Math.sign(dx || 1) * ((Math.abs(dy) * box.height * RATIO) / box.width);
      }
    }
    return { x: Math.min(a.x, a.x + dx), y: Math.min(a.y, a.y + dy), w: Math.abs(dx), h: Math.abs(dy) };
  }

  function onDown(e: React.PointerEvent) {
    if (!source) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = point(e);
    setRect(undefined);
  }
  function onMove(e: React.PointerEvent) {
    if (!start.current) return;
    setRect(frame(start.current, point(e)));
  }
  async function onUp(e: React.PointerEvent) {
    if (!start.current || !source) return;
    const r = frame(start.current, point(e));
    start.current = undefined;
    if (r.w < MIN || r.h < MIN) {
      setRect(undefined);
      return;
    }
    setRect(r);
    try {
      onChange(await cropImage(source.file, r), source.id);
    } catch {
      onChange(undefined);
    }
  }

  function reset() {
    setRect(undefined);
    onChange(undefined);
  }

  if (images.length === 0) return null;
  return (
    <section className="space-y-3" aria-label={t.import.screenshot.cropTitle}>
      <div>
        <h2 className="section-title">{t.import.screenshot.cropTitle}</h2>
        <p className="meta mt-1">{t.import.screenshot.cropHint}</p>
      </div>

      {images.length > 1 && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label={t.import.screenshot.cropPick}>
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              aria-label={t.import.screenshot.imageN.replace('{n}', String(i + 1))}
              aria-pressed={img.id === source?.id}
              onClick={() => {
                setSourceId(img.id);
                reset();
              }}
              className={cx('h-16 w-12 shrink-0 overflow-hidden rounded-control border-2', img.id === source?.id ? 'border-accent' : 'border-transparent')}
            >
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Chip active={!fixedRatio} onClick={() => setFixedRatio(false)}>
          {t.import.screenshot.cropFree}
        </Chip>
        <Chip active={fixedRatio} onClick={() => setFixedRatio(true)}>
          {t.import.screenshot.cropRatio}
        </Chip>
      </div>

      {source && (
        <div
          ref={surface}
          role="img"
          aria-label={t.import.screenshot.cropArea}
          className="relative mx-auto w-fit max-w-full touch-none overflow-hidden rounded-image bg-surface select-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={(e) => void onUp(e)}
          onPointerCancel={() => {
            start.current = undefined;
          }}
        >
          <img ref={imgRef} src={source.url} alt="" draggable={false} className="block max-h-[55vh] w-auto max-w-full" />
          {rect && (
            <div
              className="pointer-events-none absolute border-2 border-accent shadow-[0_0_0_9999px] shadow-black/45"
              style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
            />
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        {previewUrl ? (
          <>
            <img src={previewUrl} alt="" className="h-16 w-20 rounded-control object-cover" />
            <span className="flex-1 text-sm font-semibold text-accent-strong">{t.import.screenshot.cropSelected}</span>
            <IconButton icon={Trash2} label={t.import.screenshot.cropReset} onClick={reset} />
          </>
        ) : (
          <span className="flex flex-1 items-center gap-2 text-sm text-muted">
            <Crop size={18} aria-hidden />
            {t.import.screenshot.cropNone}
          </span>
        )}
      </div>
      {rect && !previewUrl && <Button variant="secondary" onClick={reset}>{t.import.screenshot.cropReset}</Button>}
    </section>
  );
}
