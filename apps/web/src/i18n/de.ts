/**
 * All German UI texts. Sections live in ./de/<section>.ts so that features can
 * own their texts without conflicts – but there are no UI strings in components.
 */
import { common, diet, nav, sync, temperature } from './de/common';
import { filters, sorts } from './de/filters';
import { random } from './de/random';
import { leftovers } from './de/leftovers';
import { shopping } from './de/shopping';
import { recipes } from './de/recipes';
import { collections } from './de/collections';
import { cook } from './de/cook';
import { importTexts } from './de/import';
import { settings } from './de/settings';
import { onboarding } from './de/onboarding';
import { ai } from './de/ai';
import { help } from './de/help';
import { more } from './de/more';
import { gaps } from './de/gaps';
import { changelog } from './de/changelog';
import { mealPlan } from './de/meal-plan';

export const de = {
  random,
  leftovers,
  shopping,
  common,
  nav,
  diet,
  temperature,
  sync,
  filters,
  sorts,
  recipes,
  collections,
  cook,
  import: importTexts,
  settings,
  onboarding,
  ai,
  help,
  more,
  gaps,
  changelog,
  mealPlan,
};

export type Texts = typeof de;
