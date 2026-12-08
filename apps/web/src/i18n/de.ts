/**
 * All German UI texts. Sections live in ./de/<section>.ts so that features can
 * own their texts without conflicts – but there are no UI strings in components.
 */
import { common, diet, nav, sync, temperature } from './de/common';
import { filters, sorts } from './de/filters';
import { random } from './de/random';
import { leftovers } from './de/leftovers';
import { shopping } from './de/shopping';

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
};

export type Texts = typeof de;
