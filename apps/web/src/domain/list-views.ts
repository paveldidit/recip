/** Layouts of the recipe list on the start page (decision 170). */
export type ListView = 'grid' | 'list' | 'compact' | 'text';

/** One button cycles through the views in this order; after the last comes the first again. */
export const LIST_VIEW_ORDER: readonly ListView[] = ['grid', 'list', 'compact', 'text'];

export const DEFAULT_LIST_VIEW: ListView = 'list';

/** Stored value → view; anything unknown (old or broken setting) falls back to the list. */
export function normalizeListView(value: unknown): ListView {
  return LIST_VIEW_ORDER.includes(value as ListView) ? (value as ListView) : DEFAULT_LIST_VIEW;
}

export function nextListView(current: ListView): ListView {
  const i = LIST_VIEW_ORDER.indexOf(current);
  return LIST_VIEW_ORDER[(i + 1) % LIST_VIEW_ORDER.length] ?? DEFAULT_LIST_VIEW;
}
