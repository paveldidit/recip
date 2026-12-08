/**
 * All German UI texts. Sections live in ./de/<section>.ts so that features can
 * own their texts without conflicts – but there are no UI strings in components.
 */
import { common, diet, nav, sync, temperature } from './de/common';
import { filters, sorts } from './de/filters';
import { settings } from './de/settings';
import { onboarding } from './de/onboarding';

export const de = {
  common,
  nav,
  diet,
  temperature,
  sync,
  filters,
  sorts,
  settings,
  onboarding,
};

export type Texts = typeof de;
