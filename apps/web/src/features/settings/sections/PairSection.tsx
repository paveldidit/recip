import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, QrCode } from 'lucide-react';
import { t } from '../../../i18n';
import { Button, Section, Sheet, toast } from '../../../ui';
import { buildSetupString, useSyncSettings } from '../../../services/setup';
import { JoinWithSetupString } from '../components/JoinWithSetupString';
import { Notice } from '../components/Notice';

const T = t.settings.pair;

function SetupQrSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [setup, setSetup] = useState<string>();
  const [qr, setQr] = useState<string>();
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void buildSetupString().then(async (s) => {
      if (cancelled || !s) return;
      setSetup(s);
      setQr(await QRCode.toDataURL(s, { errorCorrectionLevel: 'M', margin: 2, width: 320 }));
    });
    return () => {
      cancelled = true;
      setSetup(undefined);
      setQr(undefined);
    };
  }, [open]);

  async function copy() {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup);
      toast(T.copied);
    } catch {
      toast(t.common.errorGeneric, { tone: 'error' });
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={T.qrTitle}>
      <div className="space-y-4">
        <Notice tone="warn">{T.qrWarning}</Notice>
        {qr && <img src={qr} alt={T.qrTitle} className="mx-auto w-full max-w-xs rounded-card" />}
        <Button variant="secondary" icon={Copy} block onClick={() => void copy()} disabled={!setup}>
          {T.copy}
        </Button>
      </div>
    </Sheet>
  );
}

export default function PairSection() {
  const settings = useSyncSettings();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Section>
        {settings?.hasToken ? (
          <div className="space-y-3">
            <p className="text-muted">{T.intro}</p>
            <Button icon={QrCode} onClick={() => setOpen(true)}>
              {T.showQr}
            </Button>
          </div>
        ) : (
          <Notice>{T.notConfigured}</Notice>
        )}
      </Section>
      <Section title={T.joinTitle}>
        <JoinWithSetupString onJoined={() => toast(T.joined)} />
      </Section>
      <SetupQrSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
