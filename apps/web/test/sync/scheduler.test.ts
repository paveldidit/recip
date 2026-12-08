import { afterEach, describe, expect, it, vi } from 'vitest';
import { SyncScheduler, type SchedulerEnv } from '../../src/adapters/sync/scheduler';

function env(over: Partial<SchedulerEnv> = {}) {
  const visible = new Set<() => void>();
  const online = new Set<() => void>();
  const e: SchedulerEnv & { fireVisible(): void; fireOnline(): void; visible: boolean; online: boolean } = {
    visible: true,
    online: true,
    isVisible: () => e.visible,
    isOnline: () => e.online,
    onVisible: (fn) => (visible.add(fn), () => visible.delete(fn)),
    onOnline: (fn) => (online.add(fn), () => online.delete(fn)),
    now: () => Date.now(),
    fireVisible: () => visible.forEach((f) => f()),
    fireOnline: () => online.forEach((f) => f()),
    ...over,
  };
  return e;
}

function deferredRun() {
  const reasons: string[] = [];
  let active = 0;
  let maxActive = 0;
  const releases: (() => void)[] = [];
  const run = (reason: string) => {
    reasons.push(reason);
    active++;
    maxActive = Math.max(maxActive, active);
    return new Promise<void>((resolve) =>
      releases.push(() => {
        active--;
        resolve();
      }),
    );
  };
  return { run, reasons, releases, get maxActive() { return maxActive; } };
}

afterEach(() => vi.useRealTimers());

describe('SyncScheduler', () => {
  it('never runs twice in parallel and queues exactly one follow-up', async () => {
    const d = deferredRun();
    const s = new SyncScheduler(d.run, { env: env() });
    const p1 = s.trigger('a');
    const p2 = s.trigger('b');
    const p3 = s.trigger('c');
    expect(p2).toBe(p3);
    expect(d.reasons).toEqual(['a']);
    d.releases.shift()!();
    await p1;
    await vi.waitFor(() => expect(d.reasons).toEqual(['a', 'b']));
    d.releases.shift()!();
    await p2;
    expect(d.reasons).toEqual(['a', 'b']);
    expect(d.maxActive).toBe(1);
  });

  it('debounces local changes by 2.5 s', async () => {
    vi.useFakeTimers();
    const runs: string[] = [];
    const s = new SyncScheduler(async (r) => void runs.push(r), { env: env() });
    s.schedule();
    vi.advanceTimersByTime(2000);
    s.schedule();
    vi.advanceTimersByTime(2000);
    expect(runs).toEqual([]);
    vi.advanceTimersByTime(600);
    expect(runs).toEqual(['local-change']);
  });

  it('runs on start, when visible, when online and every 60 s only while visible + online', async () => {
    vi.useFakeTimers();
    const e = env();
    const runs: string[] = [];
    const s = new SyncScheduler(async (r) => void runs.push(r), { env: e });
    await s.start();
    expect(runs).toEqual(['start']);
    e.fireVisible();
    await Promise.resolve();
    e.fireOnline();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runs).toEqual(['start', 'visible', 'online', 'interval']);
    e.visible = false;
    await vi.advanceTimersByTimeAsync(60_000);
    e.visible = true;
    e.online = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runs).toHaveLength(4);
    s.stop();
  });

  it('pauses automatic runs while rate-limited, manual still works', async () => {
    const runs: string[] = [];
    const e = env();
    const s = new SyncScheduler(async (r) => void runs.push(r), { env: e });
    s.pauseUntil(Date.now() + 60_000);
    await s.trigger('interval');
    await s.trigger('manual');
    expect(runs).toEqual(['manual']);
  });

  it('swallows errors of the run function', async () => {
    const s = new SyncScheduler(async () => {
      throw new Error('boom');
    }, { env: env() });
    await expect(s.trigger('x')).resolves.toBeUndefined();
    expect(s.isRunning).toBe(false);
  });
});
