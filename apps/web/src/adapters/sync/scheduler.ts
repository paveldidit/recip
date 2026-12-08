export interface SchedulerEnv {
  isVisible(): boolean;
  isOnline(): boolean;
  /** Subscribe to visibility/online events; returns an unsubscribe function. */
  onVisible(fn: () => void): () => void;
  onOnline(fn: () => void): () => void;
  now(): number;
}

export const browserEnv: SchedulerEnv = {
  isVisible: () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
  onVisible(fn) {
    const l = () => document.visibilityState === 'visible' && fn();
    document.addEventListener('visibilitychange', l);
    return () => document.removeEventListener('visibilitychange', l);
  },
  onOnline(fn) {
    window.addEventListener('online', fn);
    return () => window.removeEventListener('online', fn);
  },
  now: () => Date.now(),
};

export interface SchedulerOptions {
  intervalMs?: number;
  debounceMs?: number;
  env?: SchedulerEnv;
}

/**
 * When to sync: app start, app becomes visible, every 60 s while visible and
 * online, 2.5 s after the last local change, when the device comes online.
 * Single-flight: never two runs in parallel; triggers during a run queue
 * exactly one follow-up run.
 */
export class SyncScheduler {
  private running?: Promise<void>;
  private queued?: Promise<void>;
  private debounce?: ReturnType<typeof setTimeout>;
  private interval?: ReturnType<typeof setInterval>;
  private unsubs: (() => void)[] = [];
  private blockedUntil = 0;
  private readonly env: SchedulerEnv;

  constructor(
    private readonly run: (reason: string) => Promise<void>,
    private readonly opts: SchedulerOptions = {},
  ) {
    this.env = opts.env ?? browserEnv;
  }

  start(): Promise<void> {
    this.stop();
    this.unsubs.push(this.env.onVisible(() => void this.trigger('visible')));
    this.unsubs.push(this.env.onOnline(() => void this.trigger('online')));
    this.interval = setInterval(() => {
      if (this.env.isVisible() && this.env.isOnline()) void this.trigger('interval');
    }, this.opts.intervalMs ?? 60_000);
    return this.trigger('start');
  }

  stop(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    if (this.interval) clearInterval(this.interval);
    if (this.debounce) clearTimeout(this.debounce);
    this.interval = undefined;
    this.debounce = undefined;
  }

  /** Debounced trigger after local changes. */
  schedule(reason = 'local-change'): void {
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.debounce = undefined;
      void this.trigger(reason);
    }, this.opts.debounceMs ?? 2_500);
  }

  /** Automatic triggers are ignored until `ts` (rate limit). Manual ones still run. */
  pauseUntil(ts: number): void {
    this.blockedUntil = ts;
  }

  get isRunning(): boolean {
    return !!this.running;
  }

  trigger(reason: string): Promise<void> {
    if (this.running) {
      this.queued ??= this.running.then(() => {
        this.queued = undefined;
        return this.trigger(reason);
      });
      return this.queued;
    }
    if (reason !== 'manual' && this.env.now() < this.blockedUntil) return Promise.resolve();
    const p = (async () => {
      try {
        await this.run(reason);
      } catch {
        /* the run function reports its own errors */
      } finally {
        this.running = undefined;
      }
    })();
    this.running = p;
    return p;
  }
}
