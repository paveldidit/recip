import type { ShoppingRow } from '@recip/shared';

/**
 * Pure logic of the shopping list page (decisions 232, 233): optimistic ticking,
 * the double-tap guard and the shared "settle" pause after which ticked rows move down.
 */

/** A second tap on the same entry within this time is ignored (double tap, decision 232). */
export const TAP_GUARD_MS = 350;

/** Optimistic `checked` per row key, shown at once until the stored state arrives. */
export type Optimistic = ReadonlyMap<string, boolean>;

/** Rows as displayed: an optimistic value wins over the stored one. */
export function applyOptimistic(rows: ShoppingRow[], optimistic: Optimistic): ShoppingRow[] {
  if (optimistic.size === 0) return rows;
  return rows.map((r) => {
    const v = optimistic.get(r.key);
    return v === undefined || v === r.checked ? r : { ...r, checked: v };
  });
}

/**
 * Drops optimistic values the stored state has caught up with. A row key contains the
 * checked flag, so a stored toggle makes the old key disappear; a key whose row now
 * has the optimistic value is settled too. Returns the same map when nothing changed.
 */
export function pruneOptimistic(optimistic: Optimistic, rows: ShoppingRow[]): Optimistic {
  if (optimistic.size === 0) return optimistic;
  const byKey = new Map(rows.map((r) => [r.key, r] as const));
  let changed = false;
  const next = new Map<string, boolean>();
  for (const [key, v] of optimistic) {
    const row = byKey.get(key);
    if (!row || row.checked === v) changed = true;
    else next.set(key, v);
  }
  return changed ? next : optimistic;
}

/** Rows without those just deleted (decision 287). A combined row that got a new record meanwhile stays. */
export function withoutRemoved(rows: ShoppingRow[], removed: ReadonlySet<string>): ShoppingRow[] {
  return removed.size === 0 ? rows : rows.filter((r) => !r.itemIds.every((id) => removed.has(id)));
}

/** Forgets deleted records the stored rows no longer contain. Returns the same set when nothing changed. */
export function pruneRemoved(removed: ReadonlySet<string>, rows: ShoppingRow[]): ReadonlySet<string> {
  if (removed.size === 0) return removed;
  const stored = new Set(rows.flatMap((r) => r.itemIds));
  const next = [...removed].filter((id) => stored.has(id));
  return next.length === removed.size ? removed : new Set(next);
}

/**
 * Double-tap guard: true when one of the records was tapped less than `windowMs` ago.
 * Records the tap in `lastTaps` (record id → time) when it is not guarded.
 */
export function guardTap(lastTaps: Map<string, number>, itemIds: readonly string[], now: number, windowMs = TAP_GUARD_MS): boolean {
  if (itemIds.some((id) => now - (lastTaps.get(id) ?? -Infinity) < windowMs)) return true;
  for (const id of itemIds) lastTaps.set(id, now);
  return false;
}

export interface TapPoint {
  x: number;
  y: number;
  /** `timeStamp` of the event: when the finger tapped, not when a busy phone got round to handling it. */
  at: number;
}

/** True for the second tap of a double tap: within `TAP_GUARD_MS` and at the same place (24 px). */
export function isRepeatedTap(last: TapPoint | null, tap: TapPoint): boolean {
  return !!last && tap.at - last.at < TAP_GUARD_MS && Math.hypot(tap.x - last.x, tap.y - last.y) <= 24;
}

/** Ticked rows stay in place until there was no tap for this long (decision 233). */
export const SETTLE_MS = 3000;
/** Length of the fade before the ticked rows move down together. */
export const LEAVE_MS = 200;

/** Records ticked since the last settle keep their place: adds the ids of a row just ticked. */
export function pinTicked(pinned: ReadonlySet<string>, itemIds: readonly string[]): ReadonlySet<string> {
  return itemIds.every((id) => pinned.has(id)) ? pinned : new Set([...pinned, ...itemIds]);
}

/** A ticked row that still stands in its category (and moves down at the next settle). */
export function isPinnedTicked(row: ShoppingRow, pinned: ReadonlySet<string>): boolean {
  return row.checked && row.itemIds.some((id) => pinned.has(id));
}

export interface Settler {
  /** Every tap restarts the pause; a tap during the fade cancels it. */
  tap(): void;
  /** Leaving the page: no callback fires afterwards. */
  dispose(): void;
}

/**
 * One shared timer for all ticked rows (decision 233): `SETTLE_MS` after the last tap,
 * `onLeave` starts the fade, `leaveMs` later `onSettle` moves the rows down. With
 * `leaveMs` 0 (reduced motion) `onSettle` comes at once. A tap during the fade calls
 * `onResume` and starts the pause again.
 */
export function createSettler(opts: { settleMs?: number; leaveMs: number; onLeave: () => void; onResume: () => void; onSettle: () => void }): Settler {
  const settleMs = opts.settleMs ?? SETTLE_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let leaving = false;
  const finish = () => {
    leaving = false;
    timer = undefined;
    opts.onSettle();
  };
  return {
    tap() {
      clearTimeout(timer);
      if (leaving) {
        leaving = false;
        opts.onResume();
      }
      timer = setTimeout(() => {
        if (opts.leaveMs <= 0) return finish();
        leaving = true;
        opts.onLeave();
        timer = setTimeout(finish, opts.leaveMs);
      }, settleMs);
    },
    dispose() {
      clearTimeout(timer);
      timer = undefined;
      leaving = false;
    },
  };
}
