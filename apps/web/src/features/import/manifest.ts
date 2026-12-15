import { lazy } from 'react';
import { Download, Inbox } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';
import { useInboxCount } from '../../services/stats';

export const importFeature: FeatureManifest = {
  id: 'import',
  nav: [
    { label: t.nav.import, icon: Download, path: '/import', order: 20, placement: 'more', tone: 'highlight' },
    { label: t.nav.inbox, icon: Inbox, path: '/import/inbox', order: 30, placement: 'more', tone: 'highlight', useBadge: useInboxCount },
  ],
  routes: [
    { path: '/import', component: lazy(() => import('./ImportHubPage')) },
    { path: '/import/url', component: lazy(() => import('./UrlImportPage')) },
    { path: '/import/bulk', component: lazy(() => import('./BulkImportPage')) },
    { path: '/import/chat', component: lazy(() => import('./ChatImportPage')) },
    { path: '/import/inbox', component: lazy(() => import('./InboxPage')) },
    { path: '/import/screenshot', component: lazy(() => import('./ScreenshotImportPage')) },
    { path: '/import/screenshots-batch', component: lazy(() => import('./ScreenshotBatchPage')) },
  ],
};
