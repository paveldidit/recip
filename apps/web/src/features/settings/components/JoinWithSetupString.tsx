import { useState } from 'react';
import { Camera, CameraOff, Link2 } from 'lucide-react';
import { t } from '../../../i18n';
import { Button, TextArea } from '../../../ui';
import { applySetupString, parseSetupString } from '../../../services/setup';
import { Notice } from './Notice';
import { QrScanner } from './QrScanner';

const T = t.settings.pair;

/** Second device: scan the QR code or paste the setup string. */
export function JoinWithSetupString({ onJoined }: { onJoined?: () => void }) {
  const [scanning, setScanning] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function apply(raw: string) {
    if (!parseSetupString(raw)) {
      setError(T.invalid);
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await applySetupString(raw);
      onJoined?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-muted">{T.joinIntro}</p>
      {scanning ? (
        <>
          <QrScanner
            onResult={(s) => {
              setScanning(false);
              setText(s);
              void apply(s);
            }}
            onError={() => {
              setScanning(false);
              setError(T.cameraError);
            }}
          />
          <Button variant="secondary" icon={CameraOff} block onClick={() => setScanning(false)}>
            {T.stopScan}
          </Button>
        </>
      ) : (
        <Button icon={Camera} block onClick={() => setScanning(true)} disabled={busy}>
          {T.scan}
        </Button>
      )}
      <TextArea
        label={T.pasteLabel}
        placeholder={T.pastePlaceholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError(undefined);
        }}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="min-h-20 font-mono text-sm"
      />
      {error && <Notice tone="error">{error}</Notice>}
      {busy && <Notice>{T.joined}</Notice>}
      <Button variant="secondary" icon={Link2} block disabled={!text.trim() || busy} onClick={() => void apply(text)}>
        {T.apply}
      </Button>
    </div>
  );
}
