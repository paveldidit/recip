import { useRef, type ReactNode } from 'react';
import { Camera, ClipboardPaste, ImagePlus } from 'lucide-react';
import { t } from '../../../i18n';
import { canReadClipboard, readClipboardImages } from '../../../services/clipboard';
import { Button, toast } from '../../../ui';

/**
 * "Foto aufnehmen", "Aus Galerie" and "Einfügen" for a photo in the editor (decision 231). Every
 * picked image goes to `onImage`; the editor then opens the crop sheet. Where the clipboard cannot be
 * read (no permission, older browser), "Einfügen" explains the long-press / Ctrl+V way instead.
 */
export function PhotoSourceButtons({
  onImage,
  disabled,
  testId,
  children,
}: {
  onImage: (file: File) => void;
  disabled?: boolean;
  /** Prefix for the test ids of the two file inputs. */
  testId: string;
  /** More buttons after the three (e.g. "Zuschneiden", "Foto entfernen"). */
  children?: ReactNode;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) onImage(f);
  };
  async function paste() {
    if (!canReadClipboard()) {
      toast(t.recipes.imagePasteHint);
      return;
    }
    const r = await readClipboardImages();
    if ('files' in r && r.files[0]) onImage(r.files[0]);
    else if ('error' in r && r.error === 'empty') toast(t.import.clipboard.empty, { tone: 'error' });
    else toast(t.recipes.imagePasteHint);
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="secondary" size="sm" icon={Camera} disabled={disabled} onClick={() => camera.current?.click()}>
        {t.recipes.imageCamera}
      </Button>
      <Button type="button" variant="secondary" size="sm" icon={ImagePlus} disabled={disabled} onClick={() => gallery.current?.click()}>
        {t.recipes.imageGallery}
      </Button>
      <Button type="button" variant="secondary" size="sm" icon={ClipboardPaste} disabled={disabled} onClick={() => void paste()}>
        {t.recipes.imagePaste}
      </Button>
      {children}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden data-testid={`${testId}-camera`} onChange={onFile} />
      <input ref={gallery} type="file" accept="image/*" hidden data-testid={`${testId}-file`} onChange={onFile} />
    </div>
  );
}
