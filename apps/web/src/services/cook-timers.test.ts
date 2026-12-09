import { describe, expect, it } from 'vitest';
import { formatClock, pauseTimer, remainingMs, resumeTimer, startTimer, tickTimers } from './cook-timers';

describe('cook timers (timestamp based)', () => {
  it('counts down from absolute timestamps, also after a long gap', () => {
    const t = startTimer('a', '10 Min.', 0, 600, 1_000);
    expect(remainingMs(t, 1_000)).toBe(600_000);
    expect(remainingMs(t, 301_000)).toBe(300_000);
    // app was in the background for 20 minutes
    expect(remainingMs(t, 1_300_000)).toBe(0);
  });

  it('finishes exactly once when time is up', () => {
    const t = startTimer('a', 'x', 0, 5, 0);
    const early = tickTimers([t], 4_000);
    expect(early.finished).toHaveLength(0);
    expect(early.timers[0]).toBe(t);
    const late = tickTimers([t], 60_000);
    expect(late.finished.map((f) => f.id)).toEqual(['a']);
    expect(late.timers[0]!.state).toBe('done');
    expect(tickTimers(late.timers, 70_000).finished).toHaveLength(0);
  });

  it('pauses and resumes without losing time', () => {
    const t = startTimer('a', 'x', 0, 60, 0);
    const p = pauseTimer(t, 20_000);
    expect(remainingMs(p, 999_999)).toBe(40_000);
    const r = resumeTimer(p, 100_000);
    expect(remainingMs(r, 110_000)).toBe(30_000);
  });

  it('formats the clock', () => {
    expect(formatClock(65_000)).toBe('1:05');
    expect(formatClock(600_000)).toBe('10:00');
    expect(formatClock(3_725_000)).toBe('1:02:05');
    expect(formatClock(400)).toBe('0:01');
  });
});
