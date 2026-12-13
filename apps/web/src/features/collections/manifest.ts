import { lazy } from 'react';
import { FolderHeart } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const collectionsFeature: FeatureManifest = {
  id: 'collections',
  collections: ['collections', 'collectionEntries'],
  nav: [{ label: t.nav.collections, icon: FolderHeart, path: '/collections', order: 10, placement: 'more', tone: 'accent' }],
  routes: [
    { path: '/collections', component: lazy(() => import('./CollectionsPage')) },
    { path: '/collections/:id', component: lazy(() => import('./CollectionDetailPage')) },
  ],
};
