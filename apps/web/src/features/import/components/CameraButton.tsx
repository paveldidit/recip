import { useRef } from 'react';
import { Camera } from 'lucide-react';
import { t } from '../../../i18n';
import { Button } from '../../../ui';

/**
 * Opens the camera directly (`capture="environment"`, back camera). Chrome on Android offers no camera in the
 * normal file picker, so this needs its own button. Where `capture` is not supported (desktop) the browser shows
 * its file picker instead. The photo is handled like any picked image – the text is still recognised on the device.
 */
export function CameraButton({ onImages, block, size }: { onImages: (files: File[]) => void; block?: boolean; size?: 'md' | 'lg' }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="camera-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) onImages(files);
        }}
      />
      <Button variant="secondary" icon={Camera} block={block} {...(size ? { size } : {})} onClick={() => input.current?.click()}>
        {t.import.screenshot.camera}
      </Button>
    </>
  );
}
