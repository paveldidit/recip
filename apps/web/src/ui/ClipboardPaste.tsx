import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { fmt, t } from '../i18n';
import {
  canReadClipboard,
  imagesFromPaste,
  readClipboardImages,
  type ClipboardImageError,
} from '../services/clipboard';
import { IconButton } from './Button';

type Problem = ClipboardImageError | { error: 'unsupported'; types: string[]; errorName?: string };

const message = (p: Problem) =>
  p.error === 'denied'
    ? t.import.clipboard.denied
    : p.error === 'heic'
      ? t.import.clipboard.heic
      : p.error === 'unsupported'
        ? t.import.clipboard.unsupported
        : t.import.clipboard.empty;

/** "Gefunden: text/plain · Fehler: DataError" – only shown, so the users can report it (decision 245). */
function detail(p: Problem): string | undefined {
  if (p.error === 'unsupported') return undefined;
  const found = p.types.length
    ? fmt(t.import.clipboard.found, { types: p.types.map((x) => x || t.import.clipboard.noType).join(', ') })
    : t.import.clipboard.foundNothing;
  return p.errorName ? `${found} · ${fmt(t.import.clipboard.error, { name: p.errorName })}` : found;
}

/**
 * "Einfügen" for images (editor and import pages, decision 245). `paste` reads the clipboard; when that
 * gives no image (iPhone: often a refusal or no image type), `fallback` shows the reason, what was found
 * and a field to long-press and choose "Einfügen" in. The native paste there delivers the image as a
 * file; text pasted into it is dropped.
 */
export function useClipboardPaste(onImages: (files: File[]) => void): { paste: () => Promise<void>; fallback: ReactNode } {
  const [problem, setProblem] = useState<Problem>();
  const cb = useRef(onImages);
  useEffect(() => {
    cb.current = onImages;
  });
  const paste = useCallback(async () => {
    if (!canReadClipboard()) {
      setProblem({ error: 'unsupported', types: [] });
      return;
    }
    const r = await readClipboardImages();
    if ('files' in r) {
      setProblem(undefined);
      cb.current(r.files);
    } else setProblem(r);
  }, []);
  const fallback = problem ? (
    <PasteField
      problem={problem}
      onClose={() => setProblem(undefined)}
      onImages={(files) => {
        setProblem(undefined);
        cb.current(files);
      }}
      onNoImage={(types) => setProblem({ error: 'empty', types })}
    />
  ) : null;
  return { paste, fallback };
}

function PasteField({
  problem,
  onClose,
  onImages,
  onNoImage,
}: {
  problem: Problem;
  onClose: () => void;
  onImages: (files: File[]) => void;
  onNoImage: (types: string[]) => void;
}) {
  const field = useRef<HTMLDivElement>(null);
  const info = detail(problem);
  return (
    <div className="w-full space-y-2 rounded-card border border-border bg-surface p-3" data-testid="paste-fallback">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm" role="status">
            {message(problem)}
          </p>
          {info && (
            <p className="meta break-words" data-testid="paste-detail">
              {info}
            </p>
          )}
        </div>
        <IconButton icon={X} label={t.import.clipboard.close} onClick={onClose} />
      </div>
      <div
        ref={field}
        role="textbox"
        aria-label={t.import.clipboard.field}
        aria-multiline={false}
        contentEditable
        suppressContentEditableWarning
        inputMode="none"
        tabIndex={0}
        data-testid="paste-field"
        data-placeholder={t.import.clipboard.field}
        className="flex min-h-14 w-full items-center justify-center rounded-control border-2 border-dashed border-border px-3 text-center text-muted outline-none empty:before:content-[attr(data-placeholder)] focus:border-accent"
        onPaste={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const files = imagesFromPaste(e.nativeEvent);
          if (files.length) onImages(files);
          else onNoImage(Array.from(e.clipboardData?.types ?? []));
        }}
        onBeforeInput={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        onInput={(e) => {
          e.currentTarget.textContent = '';
        }}
      />
      <p className="meta">{t.import.clipboard.fieldHint}</p>
    </div>
  );
}
