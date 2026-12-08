/**
 * All German UI texts. Sections live in ./de/<section>.ts so that features can
 * own their texts without conflicts – but there are no UI strings in components.
 */
import { common, diet, nav, sync, temperature } from './de/common';
import { filters, sorts } from './de/filters';
import { importTexts } from './de/import';

export const de = {
  common,
  nav,
  diet,
  temperature,
  sync,
  filters,
  sorts,
  import: importTexts,
};

export type Texts = typeof de;
