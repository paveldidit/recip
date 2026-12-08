export interface ScreenshotRef {
  id: string;
  name: string;
  lastModified: number;
}

export const DEFAULT_GROUP_GAP_MS = 90_000;

/**
 * Suggests which screenshots belong to the same recipe: sorted by modification time
 * (then name); a pause longer than `gapMs` starts a new group.
 */
export function groupScreenshots<T extends ScreenshotRef>(items: T[], gapMs = DEFAULT_GROUP_GAP_MS): T[][] {
  const sorted = [...items].sort((a, b) => a.lastModified - b.lastModified || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const groups: T[][] = [];
  let last: T | undefined;
  for (const item of sorted) {
    if (!last || item.lastModified - last.lastModified > gapMs) groups.push([item]);
    else groups[groups.length - 1]!.push(item);
    last = item;
  }
  return groups;
}

/** Moves one image to another group (`'new'` = its own new group behind the target index). Empty groups are removed. */
export function moveImage<T extends { id: string }>(groups: T[][], imageId: string, to: number | 'new', position?: number): T[][] {
  let moved: T | undefined;
  const without = groups.map((g) =>
    g.filter((x) => {
      if (x.id === imageId) {
        moved = x;
        return false;
      }
      return true;
    }),
  );
  if (!moved) return groups;
  if (to === 'new') {
    const idx = position ?? without.length;
    without.splice(idx, 0, [moved]);
  } else {
    const target = without[to];
    if (!target) return groups;
    target.push(moved);
  }
  return without.filter((g) => g.length > 0);
}

/** Merges group `index` into the previous one. */
export function mergeWithPrevious<T>(groups: T[][], index: number): T[][] {
  if (index <= 0 || index >= groups.length) return groups;
  const out = groups.map((g) => [...g]);
  out[index - 1]!.push(...out[index]!);
  out.splice(index, 1);
  return out;
}

/** Splits group `index` so that the image at `at` starts a new group. */
export function splitGroup<T>(groups: T[][], index: number, at: number): T[][] {
  const g = groups[index];
  if (!g || at <= 0 || at >= g.length) return groups;
  const out = groups.map((x) => [...x]);
  out.splice(index, 1, g.slice(0, at), g.slice(at));
  return out;
}

/** Moves an image within its group. */
export function reorder<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x!);
  return out;
}
