import { lazy } from 'react';
import { CalendarDays } from 'lucide-react';
import type { FeatureManifest } from '../../app/feature';
import { t } from '../../i18n';

/** Meal plan (feedback no. 9, decisions 264–266): sixth entry of the bottom bar, after "Rezepte". */
export const mealPlanFeature: FeatureManifest = {
  id: 'meal-plan',
  collections: ['mealPlan'],
  nav: [{ label: t.nav.plan, icon: CalendarDays, path: '/plan', order: 15, placement: 'main' }],
  routes: [{ path: '/plan', component: lazy(() => import('./MealPlanPage')) }],
};
