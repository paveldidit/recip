import { lazy } from 'react';
import { Dices } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const randomFeature: FeatureManifest = {
  id: 'random',
  nav: [{ label: t.nav.random, icon: Dices, path: '/random', order: 20, placement: 'main' }],
  routes: [{ path: '/random', component: lazy(() => import('./RandomPage')) }],
};
