import { describe, expect, it } from 'vitest';
import { clearDoneTimers, getTimers, removeAppTimer, startAppTimer, tickAppTimers, toggleAppTimer } from './timers';

const recipe = { id: 'r1', title: 'Linsensuppe' };

describe('app-wide timers (U3)', () => {
  it('start, pause, resume and finish independent of any page', () => {
    const a = startAppTimer(recipe, '10 Minuten', 1, 600, 0);
    expect(getTimers()).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem('recip.timers') ?? '[]')).toHaveLength(1);

    toggleAppTimer(a.id, 60_000); // pause with 9 min left
    expect(getTimers()[0]).toMatchObject({ state: 'paused', remainingMs: 540_000, recipeId: 'r1', recipeTitle: 'Linsensuppe' });
    toggleAppTimer(a.id, 100_000); // resume
    expect(tickAppTimers(100_000 + 539_000)).toEqual([]);
    const finished = tickAppTimers(100_000 + 540_000);
    expect(finished.map((f) => f.label)).toEqual(['10 Minuten']);
    expect(getTimers()[0]?.state).toBe('done');

    clearDoneTimers('r1');
    expect(getTimers()).toEqual([]);
    expect(localStorage.getItem('recip.timers')).toBeNull();
  });

  it('removes a single timer', () => {
    const a = startAppTimer(recipe, '5 Minuten', 0, 300, 0);
    startAppTimer({ id: 'r2', title: 'Reis' }, '20 Minuten', 0, 1200, 0);
    removeAppTimer(a.id);
    expect(getTimers().map((x) => x.recipeId)).toEqual(['r2']);
  });
});
