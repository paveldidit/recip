import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { StepImage } from '@recip/shared';
import { useImageUrl } from '../services/images';
import { cx } from './cx';

/**
 * Photo of a cooking step. Loads only when it comes near the screen (`lazy`). The large
 * variant downloads the large file; meanwhile it shows the thumbnail if that is already on the
 * phone, otherwise a calm placeholder with the same size (no layout jump).
 */
export function StepPhoto({
  photo,
  variant = 'thumb',
  lazy = false,
  contain = false,
  className,
}: {
  photo: Pick<StepImage, 'image' | 'imageThumb'>;
  variant?: 'thumb' | 'large';
  lazy?: boolean;
  /** Whole photo at its own aspect ratio, fitted into the box, instead of filling (cropping to) it. */
  contain?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!lazy);
  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible(true);
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  const main = useImageUrl(
    visible ? (variant === 'large' ? photo.image : photo.imageThumb) : undefined,
  );
  const cachedThumb = useImageUrl(
    visible && variant === 'large' && !main ? photo.imageThumb : undefined,
    { localOnly: true },
  );
  const src = main ?? cachedThumb;
  return (
    <div
      ref={ref}
      className={cx(
        'relative overflow-hidden',
        contain && src ? 'bg-transparent' : 'bg-surface',
        className,
      )}
      aria-busy={!main || undefined}
    >
      {src ? (
        <img
          src={src}
          alt=""
          className={cx('h-full w-full', contain ? 'object-contain' : 'object-cover')}
          decoding="async"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-muted" aria-hidden>
          <ImageIcon
            size={variant === 'large' ? 40 : 24}
            strokeWidth={1.5}
            className="animate-pulse"
          />
        </div>
      )}
    </div>
  );
}
