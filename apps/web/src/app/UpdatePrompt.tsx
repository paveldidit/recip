import { useEffect } from 'react';
import { t } from '../i18n';
import { toast } from '../ui';

/** Registers the service worker and shows "Neue Version verfügbar – neu laden". */
export function UpdatePrompt() {
  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
    let cancelled = false;
    void import('virtual:pwa-register').then(({ registerSW }) => {
      if (cancelled) return;
      const update = registerSW({
        onNeedRefresh() {
          toast(t.common.updateAvailable, {
            durationMs: 0,
            action: { label: t.common.updateReload, onClick: () => void update(true) },
          });
        },
        onOfflineReady() {
          toast(t.common.offlineReady);
        },
        onRegisteredSW(_url, reg) {
          // check for updates every hour while open
          if (reg) setInterval(() => void reg.update(), 60 * 60 * 1000);
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
