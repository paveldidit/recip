/**
 * Hybrid clock: timestamps are never lower than the newest timestamp seen
 * (locally or from the remote) + 1 ms. Protects last-write-wins against
 * phones whose clock runs behind.
 */
export class HybridClock {
  private last: number;

  constructor(
    initial = 0,
    private readonly nowFn: () => number = () => Date.now(),
  ) {
    this.last = initial;
  }

  /** Next timestamp as ISO string. */
  now(): string {
    const t = Math.max(this.nowFn(), this.last + 1);
    this.last = t;
    return new Date(t).toISOString();
  }

  /** Feed timestamps seen from the remote. */
  observe(iso: string | undefined): void {
    if (!iso) return;
    const t = Date.parse(iso);
    if (Number.isFinite(t) && t > this.last) this.last = t;
  }

  get lastMillis(): number {
    return this.last;
  }
}
