import type { FeatureManifest } from '../app/feature';
import { recipesFeature } from './recipes/manifest';
import { randomFeature } from './random/manifest';
import { leftoversFeature } from './leftovers/manifest';
import { shoppingFeature } from './shopping/manifest';
import { moreFeature } from './more/manifest';
import { collectionsFeature } from './collections/manifest';
import { importFeature } from './import/manifest';
import { settingsFeature } from './settings/manifest';
import { onboardingFeature } from './onboarding/manifest';
import { helpFeature } from './help/manifest';
import { gapsFeature } from './gaps/manifest';
import { changelogFeature } from './changelog/manifest';
import { mealPlanFeature } from './meal-plan/manifest';

/**
 * All feature modules. Router + navigation are generated from this list.
 * New feature = new folder under features/ + one entry here.
 */
export const features: FeatureManifest[] = [
  recipesFeature,
  mealPlanFeature,
  randomFeature,
  leftoversFeature,
  shoppingFeature,
  moreFeature,
  collectionsFeature,
  importFeature,
  gapsFeature,
  settingsFeature,
  onboardingFeature,
  helpFeature,
  changelogFeature,
];
