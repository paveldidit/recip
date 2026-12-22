import { lazy } from 'react';
import { Menu } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const moreFeature: FeatureManifest = {
  id: 'more',
  nav: [
    {
      label: t.nav.more,
      icon: Menu,
      path: '/more',
      order: 50,
      placement: 'main',
      activePrefixes: ['/collections', '/import', '/settings', '/trash', '/help', '/gaps'],
    },
  ],
  routes: [{ path: '/more', component: lazy(() => import('./MorePage')) }],
};
