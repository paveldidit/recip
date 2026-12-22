import { lazy } from 'react';
import { Settings } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const settingsFeature: FeatureManifest = {
  id: 'settings',
  nav: [{ label: t.nav.settings, icon: Settings, path: '/settings', order: 90, placement: 'more', compact: true }],
  routes: [
    { path: '/settings', component: lazy(() => import('./SettingsPage')) },
    { path: '/settings/palette/new', component: lazy(() => import('./PaletteEditPage')) },
    { path: '/settings/palette/:id', component: lazy(() => import('./PaletteEditPage')) },
    { path: '/settings/:section', component: lazy(() => import('./SettingsSectionPage')) },
  ],
  collections: ['settingsShared', 'ingredientsCustom'],
};
