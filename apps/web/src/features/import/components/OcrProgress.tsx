import type { HTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import type { OcrProgress as Progress } from '../../../services/ocr';
import { Button } from '../../../ui';
import { ProgressBar } from '../../../ui/ProgressBar';
import { cx } from '../../../ui/cx';

/**
 * Progress of the text recognition with "Abbrechen", shared by the screenshot import and the link
 * import with screenshots. Further attributes (`role`, margins in `className`) go to the outer box.
 */
export function OcrProgress({
  progress,
  onCancel,
  className,
  ...rest
}: { progress: Progress | undefined; onCancel: () => void } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('space-y-3', className)} {...rest}>
      <p className="flex items-center gap-2 font-bold">
        <Loader2 size={20} className="animate-spin" aria-hidden />
        {t.import.screenshot.recognizing}
      </p>
      <ProgressBar value={progress?.ratio ?? 0} label={t.import.screenshot.recognizing} />
      <p className="meta">
        {progress && progress.status !== 'loading' ? fmt(t.import.screenshot.progress, { i: progress.index + 1, n: progress.total }) : t.import.screenshot.progressLoading}
      </p>
      <Button variant="ghost" onClick={onCancel}>
        {t.common.cancel}
      </Button>
    </div>
  );
}

/** The message for a text recognition that gave no recipe; `undefined` after a cancel (no message). */
export function ocrErrorText(kind: 'empty' | 'aborted' | 'failed'): string | undefined {
  if (kind === 'aborted') return undefined;
  return kind === 'empty' ? t.import.screenshot.nothingRecognized : t.import.screenshot.ocrFailed;
}
