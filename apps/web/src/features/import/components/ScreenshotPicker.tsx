import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, X } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import { reorder } from '../../../services/import-lib/grouping';
import { Button, IconButton } from '../../../ui';
import type { PickedImage } from '../../../ui/CropTool';
import { CameraButton } from './CameraButton';
import { PasteImagesButton } from './PasteImagesButton';

let seq = 0;

/** Picked screenshots with preview URLs; the URLs are released when the page closes. */
export function usePickedImages() {
  const [images, setImages] = useState<PickedImage[]>([]);
  const urls = useRef<string[]>([]);
  useEffect(
    () => () => {
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );
  const addFiles = useCallback((list: FileList | File[] | null) => {
    if (!list?.length) return;
    const added = Array.from(list)
      .filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(f.name))
      .map((file) => {
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        return { id: `s${++seq}`, file, url };
      });
    if (added.length) setImages((prev) => [...prev, ...added]);
  }, []);
  return { images, setImages, addFiles };
}

/**
 * Choosing screenshots: gallery, camera, clipboard, then the order of the pictures
 * (shared by the screenshot import and the link import with screenshots, decision 178).
 * `large` shows the big drop area of the screenshot import while nothing is picked.
 */
export function ScreenshotPicker({
  images,
  onAdd,
  onChange,
  large,
}: {
  images: PickedImage[];
  onAdd: (files: FileList | File[] | null) => void;
  onChange: (next: PickedImage[] | ((prev: PickedImage[]) => PickedImage[])) => void;
  large?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const fileInput = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      multiple
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(e) => {
        onAdd(e.target.files);
        e.target.value = '';
      }}
    />
  );

  if (images.length === 0)
    return (
      <div className="space-y-3">
        {fileInput}
        {large ? (
          <>
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border bg-surface text-accent-strong"
            >
              <ImagePlus size={32} aria-hidden />
              <span className="font-bold">{t.import.screenshot.pick}</span>
            </button>
            <CameraButton block onImages={onAdd} />
            <PasteImagesButton block onImages={onAdd} />
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={ImagePlus} onClick={() => input.current?.click()}>
              {t.import.screenshot.pick}
            </Button>
            <CameraButton onImages={onAdd} />
            <PasteImagesButton onImages={onAdd} />
          </div>
        )}
      </div>
    );

  return (
    <div className="space-y-4">
      {fileInput}
      <div>
        <h2 className="section-title">{t.import.screenshot.order}</h2>
        <p className="meta">{t.import.screenshot.orderHint}</p>
      </div>
      <ul className="space-y-2">
        {images.map((img, i) => (
          <li key={img.id} className="flex items-center gap-3 rounded-card bg-surface p-2">
            <img src={img.url} alt="" className="h-20 w-14 shrink-0 rounded-control object-cover" />
            <span className="min-w-0 flex-1 font-semibold">{fmt(t.import.screenshot.imageN, { n: i + 1 })}</span>
            <IconButton icon={ArrowUp} label={t.import.screenshot.moveUp} disabled={i === 0} onClick={() => onChange((p) => reorder(p, i, i - 1))} />
            <IconButton icon={ArrowDown} label={t.import.screenshot.moveDown} disabled={i === images.length - 1} onClick={() => onChange((p) => reorder(p, i, i + 1))} />
            <IconButton icon={X} label={t.import.screenshot.remove} onClick={() => onChange((p) => p.filter((x) => x.id !== img.id))} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={ImagePlus} onClick={() => input.current?.click()}>
          {t.import.screenshot.addMore}
        </Button>
        <CameraButton onImages={onAdd} />
        <PasteImagesButton onImages={onAdd} />
      </div>
    </div>
  );
}
