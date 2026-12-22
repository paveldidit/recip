import { lazy } from 'react';
import type { FeatureManifest } from '../../app/feature';

/** "Neu in reciP" (decision 268): list of changes, reached from the app version on "Einstellungen". */
export const changelogFeature: FeatureManifest = {
  id: 'changelog',
  routes: [{ path: '/changelog', component: lazy(() => import('./ChangelogPage')) }],
};
