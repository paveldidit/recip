import { lazy } from 'react';
import { CircleHelp } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const helpFeature: FeatureManifest = {
  id: 'help',
  nav: [{ label: t.nav.help, icon: CircleHelp, path: '/help', order: 95, placement: 'more', compact: true }],
  routes: [{ path: '/help', component: lazy(() => import('./HelpPage')) }],
};
