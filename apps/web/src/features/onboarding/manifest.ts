import { lazy } from 'react';
import type { FeatureManifest } from '../../app/feature';
import { WELCOME_PATH } from './OnboardingGuard';

/** First-start flow (no nav entry). The redirect guard lives in OnboardingGuard (used by the app shell). */
export const onboardingFeature: FeatureManifest = {
  id: 'onboarding',
  routes: [{ path: WELCOME_PATH, component: lazy(() => import('./OnboardingPage')), fullscreen: true }],
  collections: ['settingsShared'],
};
