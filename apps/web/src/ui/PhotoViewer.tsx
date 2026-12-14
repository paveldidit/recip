import { useCallback, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { StepImage } from '@recip/shared';
import { IconButton } from './Button';
import { StepPhoto } from './StepPhoto';

type HistoryState = Record<string, unknown> | null;
const MARK = 'recipPhotoViewer';

/**
 * Photo over the whole screen at its own aspect ratio (decision 215). Opening it adds a history
 * entry with the same URL, so the phone's back button closes the viewer and not the page below.
 * Closing with the button or Escape goes back through that entry as well.
 */
export function PhotoViewer({
  photo,
  label,
  closeLabel,
  onClose,
}: {
  photo: Pick<StepImage, 'image' | 'imageThumb'>;
  label: string;
  closeLabel: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pushed = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // keep react-router's own state (idx, key) so the router sees the same location
    window.history.pushState({ ...((window.history.state as HistoryState) ?? {}), [MARK]: true }, '');
    pushed.current = true;
    const onPop = () => {
      if (!pushed.current) return;
      pushed.current = false;
      closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const close = useCallback(() => {
    if (pushed.current && (window.history.state as HistoryState)?.[MARK]) window.history.back();
    else closeRef.current();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={close}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-black p-0 backdrop:bg-black"
    >
      <div className="safe-top safe-bottom flex h-full flex-col">
        <div className="flex justify-end px-3 pt-3">
          <IconButton
            icon={X}
            label={closeLabel}
            variant="overlay"
            size={48}
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
          />
        </div>
        <div className="min-h-0 flex-1 p-3">
          <StepPhoto photo={photo} variant="large" contain className="h-full w-full rounded-card" />
        </div>
      </div>
    </dialog>
  );
}
