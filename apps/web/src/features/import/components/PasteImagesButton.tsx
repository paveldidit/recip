import { ClipboardPaste } from 'lucide-react';
import { t } from '../../../i18n';
import { canReadClipboard, readClipboardImages } from '../../../services/clipboard';
import { Button, toast } from '../../../ui';

/** Reads screenshots from the clipboard. Hidden where the browser cannot read images from it. */
export function PasteImagesButton({
  onImages,
  block,
}: {
  onImages: (files: File[]) => void;
  block?: boolean;
}) {
  if (!canReadClipboard()) return null;
  async function paste() {
    const r = await readClipboardImages();
    if ('files' in r) onImages(r.files);
    else
      toast(r.error === 'denied' ? t.import.clipboard.denied : t.import.clipboard.empty, {
        tone: 'error',
      });
  }
  return (
    <Button variant="secondary" icon={ClipboardPaste} block={block} onClick={() => void paste()}>
      {t.import.clipboard.paste}
    </Button>
  );
}
