import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { fmt, plural, t } from '../../../i18n';
import { Button, Section, Toggle, toast } from '../../../ui';
import { useLocalSetting } from '../../../services/settings';
import { formatBytes, isIos, isStandalone, requestPersistentStorage, setOfflineAllImages, useStorageInfo } from '../../../services/storage';
import { Notice } from '../components/Notice';

const T = t.settings.storage;

export default function StorageSection() {
  const [info, refresh] = useStorageInfo();
  const offlineAll = useLocalSetting('offlineAllImages');
  const [downloading, setDownloading] = useState(false);
  /** Answer of the browser to "Dauerhaft speichern" (U28); undefined until asked. */
  const [persistAnswer, setPersistAnswer] = useState<boolean>();

  return (
    <>
      <Section>
        <dl className="divide-y divide-divider rounded-card bg-surface px-4">
          <div className="flex min-h-11 items-center justify-between gap-3 py-2">
            <dt className="text-muted">{T.usage}</dt>
            <dd className="font-semibold">
              {info?.usage !== undefined ? fmt(T.usageValue, { used: formatBytes(info.usage)!, quota: formatBytes(info.quota) ?? T.unknown }) : T.unknown}
            </dd>
          </div>
          {info && (
            <div className="py-2 text-sm text-muted">{plural(T.images, info.images.count, { size: formatBytes(info.images.bytes)! })}</div>
          )}
        </dl>
      </Section>
      <Section>
        {info?.persisted || persistAnswer ? (
          <Notice tone="ok">{persistAnswer ? T.persistGranted : T.persisted}</Notice>
        ) : (
          <div className="space-y-3">
            <Notice tone="warn">{persistAnswer === false ? T.persistDenied : T.notPersisted}</Notice>
            <Button
              variant="secondary"
              icon={ShieldCheck}
              onClick={() =>
                void requestPersistentStorage().then((granted) => {
                  setPersistAnswer(granted);
                  refresh();
                })
              }
            >
              {T.requestPersist}
            </Button>
          </div>
        )}
      </Section>
      <Section>
        <Toggle
          checked={!!offlineAll}
          label={T.offlineAll}
          description={downloading ? T.downloading : T.offlineAllHint}
          onChange={(on) => {
            setDownloading(on);
            void setOfflineAllImages(on)
              .then((n) => {
                if (n > 0) toast(plural(t.settings.syncLog.imagesDownloaded, n));
              })
              .finally(() => {
                setDownloading(false);
                refresh();
              });
          }}
        />
      </Section>
      {isIos() && !isStandalone() && (
        <Section>
          <Notice tone="warn">{T.iosHint}</Notice>
        </Section>
      )}
    </>
  );
}
