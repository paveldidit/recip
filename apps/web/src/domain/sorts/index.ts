import { Registry, type SortDefinition } from '@recip/shared';
import { t } from '../../i18n';

/** Sort registry. New sort = one entry. */
export const sorts = new Registry<SortDefinition>('sorts').registerAll([
  {
    id: 'recent',
    label: t.sorts.recent,
    compare: (a, b) => b.recipe.createdAt.localeCompare(a.recipe.createdAt),
  },
  {
    id: 'alpha',
    label: t.sorts.alpha,
    compare: (a, b) => a.recipe.title.localeCompare(b.recipe.title, 'de'),
  },
  {
    id: 'lastCooked',
    label: t.sorts.lastCooked,
    compare: (a, b) => (b.lastCookedAt ?? '').localeCompare(a.lastCookedAt ?? ''),
  },
  {
    id: 'longNotCooked',
    label: t.sorts.longNotCooked,
    compare: (a, b) => (a.lastCookedAt ?? '').localeCompare(b.lastCookedAt ?? ''),
  },
  {
    id: 'rating',
    label: t.sorts.rating,
    compare: (a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || a.recipe.title.localeCompare(b.recipe.title, 'de'),
  },
]);
