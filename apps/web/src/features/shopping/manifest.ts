import { lazy } from 'react';
import { ShoppingBasket } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const shoppingFeature: FeatureManifest = {
  id: 'shopping',
  collections: ['shopping'],
  nav: [{ label: t.nav.shopping, icon: ShoppingBasket, path: '/shopping', order: 40, placement: 'main' }],
  routes: [{ path: '/shopping', component: lazy(() => import('./ShoppingPage')) }],
};
