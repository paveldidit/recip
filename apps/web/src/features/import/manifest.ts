import { lazy } from 'react';
import { Download, Inbox } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const importFeature: FeatureManifest = {
  id: 'import',
  nav: [
    { label: t.nav.import, icon: Download, path: '/import', order: 20, placement: 'more' },
    { label: t.nav.inbox, icon: Inbox, path: '/import/inbox', order: 30, placement: 'more' },
  ],
  routes: [
    { path: '/import', component: lazy(() => import('./ImportHubPage')) },
    { path: '/import/inbox', component: lazy(() => import('./InboxPage')) },
  ],
};
