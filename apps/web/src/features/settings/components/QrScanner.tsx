import { useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import { t } from '../../../i18n';

/**
 * Camera QR scanner (getUserMedia + jsQR, works in Android Chrome and iOS Safari).
 * Calls onResult once with the decoded text; onError if the camera is unavailable.
 */
export function QrScanner({ onResult, onError }: { onResult: (text: string) => void; onError: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const done = useRef(false);
  const cbs = useRef({ onResult, onError });
  cbs.current = { onResult, onError };

  useEffect(() => {
    let stream: MediaStream | undefined;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = () => {
      if (stopped) return;
      const v = videoRef.current;
      if (v && ctx && v.readyState >= v.HAVE_ENOUGH_DATA && v.videoWidth) {
        // Downscale for speed; QR codes stay readable.
        const scale = Math.min(1, 640 / v.videoWidth);
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code?.data && !done.current) {
          done.current = true;
          cbs.current.onResult(code.data);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) return;
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        raf = requestAnimationFrame(tick);
      } catch {
        if (!stopped) cbs.current.onError();
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-card bg-surface">
        <video ref={videoRef} className="aspect-square w-full object-cover" playsInline muted autoPlay />
      </div>
      <p className="meta text-center">{t.settings.pair.scanning}</p>
    </div>
  );
}
