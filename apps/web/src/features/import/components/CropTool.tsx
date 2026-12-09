import { useEffect, useRef, useState } from 'react';
import { Crop, Trash2 } from 'lucide-react';
import { t } from '../../../i18n';
import { cropImage, type CropRect } from '../../../services/ocr';
import { fit, frameAround, RATIO, resizeFrom, type Corner } from '../../../services/import-lib/crop-frame';
import { Chip, IconButton } from '../../../ui';
import { cx } from '../../../ui/cx';

export interface PickedImage {
  id: string;
  file: File;
  url: string;
}

/**
 * Cut the dish photo out of one of the screenshots. The screenshot is shown in full width
 * and scrolls normally (long "scroll screenshots" too). A tap places a frame; the frame is
 * moved by dragging it and resized at its corners. Pointer events work for touch and mouse.
 */
type Drag = { mode: 'move' | Corner; startX: number; startY: number; rect: CropRect; w: number; h: number };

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
  const [fixedRatio, setFixedRatio] = useState(true);
  const [rect, setRect] = useState<CropRect>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const imgBox = useRef<HTMLDivElement>(null);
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

  async function commit(r: CropRect) {
    if (!source) return;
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

  // --- tap on the image (outside the frame) places a new frame; scrolling stays possible ---
  function onImageDown(e: React.PointerEvent) {
    tap.current = { x: e.clientX, y: e.clientY };
  }
  function onImageUp(e: React.PointerEvent) {
    const start = tap.current;
    tap.current = undefined;
    if (!start || !imgBox.current || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
    const box = imgBox.current.getBoundingClientRect();
    const r = frameAround((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height, box.width, box.height, fixedRatio);
    setRect(r);
    void commit(r);
  }

  // --- moving / resizing the frame ---
  function onFrameDown(e: React.PointerEvent, mode: Drag['mode']) {
    if (!rect || !imgBox.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = imgBox.current.getBoundingClientRect();
    drag.current = { mode, startX: e.clientX, startY: e.clientY, rect, w: box.width, h: box.height };
  }
  function onFrameMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / d.w;
    const dy = (e.clientY - d.startY) / d.h;
    setRect(d.mode === 'move' ? fit({ ...d.rect, x: d.rect.x + dx, y: d.rect.y + dy }) : resizeFrom(d.mode, d.rect, dx, dy, d.w, d.h, fixedRatio));
  }
  function onFrameUp() {
    if (!drag.current) return;
    drag.current = undefined;
    if (rect) void commit(rect);
  }

  function switchRatio(fixed: boolean) {
    setFixedRatio(fixed);
    if (!fixed || !rect || !imgBox.current) return;
    // keep centre and width, give the frame 4:3
    const box = imgBox.current.getBoundingClientRect();
    const h = (rect.w * box.width) / RATIO / box.height;
    const next = fit({ x: rect.x, y: rect.y + rect.h / 2 - h / 2, w: rect.w, h });
    setRect(next);
    void commit(next);
  }

  if (images.length === 0) return null;
  const frameHandlers = { onPointerMove: onFrameMove, onPointerUp: onFrameUp, onPointerCancel: onFrameUp };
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
              <img src={img.url} alt="" className="h-full w-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Chip active={fixedRatio} onClick={() => switchRatio(true)}>
          {t.import.screenshot.cropRatio}
        </Chip>
        <Chip active={!fixedRatio} onClick={() => switchRatio(false)}>
          {t.import.screenshot.cropFree}
        </Chip>
      </div>

      {source && (
        <div className="max-h-[70vh] overflow-y-auto overscroll-contain rounded-image bg-surface p-3">
          <div
            ref={imgBox}
            role="img"
            aria-label={t.import.screenshot.cropArea}
            className="relative select-none"
            onPointerDown={onImageDown}
            onPointerUp={onImageUp}
            onPointerCancel={() => {
              tap.current = undefined;
            }}
          >
            <img src={source.url} alt="" draggable={false} className="pointer-events-none block h-auto w-full" />
            {rect && (
              <div
                data-testid="crop-frame"
                className="absolute touch-none border-2 border-accent shadow-[0_0_0_9999px] shadow-black/45"
                style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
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
          </div>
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
    </section>
  );
}
