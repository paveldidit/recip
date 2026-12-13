import { describe, expect, it } from 'vitest';
import { DEFAULT_LIST_VIEW, LIST_VIEW_ORDER, nextListView, normalizeListView } from './list-views';

describe('list views', () => {
  it('cycles grid → list → compact → text → grid', () => {
    expect(LIST_VIEW_ORDER).toEqual(['grid', 'list', 'compact', 'text']);
    expect(nextListView('grid')).toBe('list');
    expect(nextListView('list')).toBe('compact');
    expect(nextListView('compact')).toBe('text');
    expect(nextListView('text')).toBe('grid');
  });

  it('keeps known values and falls back to the list for anything else', () => {
    for (const v of LIST_VIEW_ORDER) expect(normalizeListView(v)).toBe(v);
    expect(DEFAULT_LIST_VIEW).toBe('list');
    for (const v of [undefined, null, '', 'table', 3, {}]) expect(normalizeListView(v)).toBe('list');
  });
});
