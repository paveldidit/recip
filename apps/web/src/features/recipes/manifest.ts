import { lazy } from 'react';
import { History, House } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

export const recipesFeature: FeatureManifest = {
  id: 'recipes',
  collections: ['recipes', 'favorites', 'ratings', 'notes', 'cookLog'],
  nav: [
    { label: t.nav.recipes, icon: House, path: '/', order: 10, placement: 'main', activePrefixes: ['/recipes'] },
    { label: t.nav.trash, icon: History, path: '/trash', order: 80, placement: 'more', tone: 'warning' },
  ],
  routes: [
    { path: '/', component: lazy(() => import('./pages/RecipeListPage')) },
    { path: '/trash', component: lazy(() => import('./pages/TrashPage')) },
    { path: '/recipes/new', component: lazy(() => import('./pages/RecipeEditPage')), fullscreen: true },
    { path: '/recipes/:id', component: lazy(() => import('./pages/RecipeDetailPage')), fullscreen: true },
    { path: '/recipes/:id/edit', component: lazy(() => import('./pages/RecipeEditPage')), fullscreen: true },
    { path: '/recipes/:id/cook', component: lazy(() => import('./pages/CookModePage')), fullscreen: true },
  ],
};
