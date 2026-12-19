import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { t } from '../../../i18n';
import { Button, Sheet } from '../../../ui';
import { CropTool, type CropToolHandle, type PickedImage } from '../../../ui/CropTool';

/**
 * Cutting out a recipe or step photo in the editor (decision 231). One image in the crop tool of the
 * import (frame and corners take the gesture, swiping on the image scrolls the sheet). Nothing is
 * stored here: `onDone` gets the cut-out ("Ausschnitt übernehmen") or the image itself ("Ganzes Bild").
 */
export function PhotoCropSheet({
  image,
  title,
  allowWhole = true,
  busy = false,
  onDone,
  onClose,
}: {
  image: Blob;
  title: string;
  /** "Ganzes Bild"; off when an existing photo is cut again (the whole image is what is there). */
  allowWhole?: boolean;
  busy?: boolean;
  onDone: (blob: Blob) => void;
  onClose: () => void;
}) {
  const crop = useRef<CropToolHandle>(null);
  const [cut, setCut] = useState<Blob>();
  const [working, setWorking] = useState(false);
  const picked = useMemo<PickedImage>(() => {
    const file = image instanceof File ? image : new File([image], 'photo', { type: image.type || 'image/jpeg' });
    return { id: 'photo', file, url: URL.createObjectURL(file) };
  }, [image]);
  useEffect(() => () => URL.revokeObjectURL(picked.url), [picked.url]);

  async function apply() {
    setWorking(true);
    try {
      const blob = (await crop.current?.applyPending()) ?? cut;
      // no frame yet (image still loading) or cutting failed (the crop tool shows why): stay open
      if (blob) onDone(blob);
    } finally {
      setWorking(false);
    }
  }

  const disabled = busy || working;
  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      footer={
        <div className="flex flex-col gap-2 pb-1">
          <Button block icon={Check} disabled={disabled} onClick={() => void apply()}>
            {t.recipes.cropSheetApply}
          </Button>
          <div className="flex gap-2">
            {allowWhole && (
              <Button variant="secondary" block disabled={disabled} onClick={() => onDone(image)}>
                {t.recipes.cropSheetWhole}
              </Button>
            )}
            <Button variant="ghost" block disabled={disabled} onClick={onClose}>
              {t.recipes.cropSheetCancel}
            </Button>
          </div>
        </div>
      }
    >
      <CropTool
        ref={crop}
        images={[picked]}
        value={cut}
        onChange={(b) => setCut(b)}
        frameOnly
        chooseRatio
        labels={{ cropTitle: t.recipes.cropSheetSection, cropHint: t.recipes.cropSheetHint, cropArea: t.recipes.cropSheetArea }}
      />
    </Sheet>
  );
}
