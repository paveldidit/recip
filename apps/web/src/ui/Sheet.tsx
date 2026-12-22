import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { t } from '../i18n';
import { Button, IconButton } from './Button';
import { toastSlotRef } from './Toast';

/** Bottom sheet / dialog based on <dialog> (accessible, focus-trapped by the browser). */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  toasts,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** For sheets that stay open after an action with a message: shows messages at the end of the sheet, in a row of their own. */
  toasts?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      // the close event comes a moment after close(): when the sheet was opened again in between (a quick second
      // back gesture asks again, decision 249), it belongs to the earlier closing and must not close the new one
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none rounded-t-[28px] bg-bg p-0 text-text backdrop:bg-black/40 sm:mx-auto sm:mb-auto sm:max-w-lg sm:rounded-[28px]"
    >
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center gap-2 px-5 pt-4 pb-2">
            <h2 className="section-title flex-1">{title}</h2>
            <IconButton icon={X} label={t.common.close} onClick={onClose} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
          {footer && <div className="safe-bottom border-t border-divider px-5 pt-3">{footer}</div>}
          {toasts && <div ref={toastSlotRef} className="shrink-0" />}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = t.common.confirm,
  cancelLabel = t.common.cancel,
  danger,
  onConfirm,
  onCancel,
  onClose,
}: {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  /** The cancel button, when it should do more than closing (closing by swipe or Escape only calls `onClose`). */
  onCancel?: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            block
            onClick={() => {
              onCancel?.();
              onClose();
            }}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            block
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {text && <p className="text-muted">{text}</p>}
    </Sheet>
  );
}
