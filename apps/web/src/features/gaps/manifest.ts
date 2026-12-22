import { lazy } from 'react';
import { ListTodo } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';
import { useGapCount } from '../../services/gaps';

/** "Angaben ergänzen" (F57, decision 258): recipes with missing details as a list to work through. */
export const gapsFeature: FeatureManifest = {
  id: 'gaps',
  collections: ['recipes'],
  nav: [
    {
      label: t.nav.gaps,
      icon: ListTodo,
      path: '/gaps',
      order: 35,
      placement: 'more',
      tone: 'accent',
      useBadge: useGapCount,
      badgeLabel: t.gaps.badge,
    },
  ],
  routes: [{ path: '/gaps', component: lazy(() => import('./GapsPage')) }],
};
