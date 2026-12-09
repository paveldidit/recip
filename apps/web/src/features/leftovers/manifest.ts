import { lazy } from 'react';
import { Carrot } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const leftoversFeature: FeatureManifest = {
  id: 'leftovers',
  nav: [{ label: t.nav.leftovers, icon: Carrot, path: '/leftovers', order: 30, placement: 'main' }],
  routes: [{ path: '/leftovers', component: lazy(() => import('./LeftoversPage')) }],
};
