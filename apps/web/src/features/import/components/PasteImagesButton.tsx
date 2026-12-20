import { ClipboardPaste } from 'lucide-react';
import { t } from '../../../i18n';
import { canReadClipboard } from '../../../services/clipboard';
import { Button, useClipboardPaste } from '../../../ui';

/**
 * Reads screenshots from the clipboard. Hidden where the browser cannot read images from it. When reading
 * gives no image, the fallback field below the button takes a long-press paste (decision 245).
 */
export function PasteImagesButton({
  onImages,
  block,
}: {
  onImages: (files: File[]) => void;
  block?: boolean;
}) {
  const { paste, fallback } = useClipboardPaste(onImages);
  if (!canReadClipboard()) return null;
  return (
    <>
      <Button variant="secondary" icon={ClipboardPaste} block={block} onClick={() => void paste()}>
        {t.import.clipboard.paste}
      </Button>
      {fallback}
    </>
  );
}
