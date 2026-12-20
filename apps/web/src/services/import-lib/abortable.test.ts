import { describe, expect, it, vi } from 'vitest';
import { abortable, throwIfAborted } from './abortable';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('abortable (decision 241)', () => {
  it('passes the result through without a cancel', async () => {
    await expect(abortable(Promise.resolve(3), new AbortController().signal)).resolves.toBe(3);
    await expect(abortable(Promise.resolve(4), undefined)).resolves.toBe(4);
  });

  it('passes a failure through', async () => {
    await expect(abortable(Promise.reject(new Error('boom')), new AbortController().signal)).rejects.toThrow('boom');
  });

  it('rejects at once on a cancel and hands a late result to onLate', async () => {
    const work = deferred<string>();
    const onLate = vi.fn();
    const ctrl = new AbortController();
    const waiting = abortable(work.promise, ctrl.signal, onLate);
    ctrl.abort();
    await expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
    expect(onLate).not.toHaveBeenCalled();
    work.resolve('worker');
    await Promise.resolve();
    expect(onLate).toHaveBeenCalledWith('worker');
  });

  it('rejects right away when the signal is already aborted', async () => {
    const onLate = vi.fn();
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(abortable(Promise.resolve(1), ctrl.signal, onLate)).rejects.toMatchObject({ name: 'AbortError' });
    await Promise.resolve();
    expect(onLate).toHaveBeenCalledWith(1);
  });

  it('ignores a late failure after a cancel', async () => {
    const work = deferred<string>();
    const ctrl = new AbortController();
    const waiting = abortable(work.promise, ctrl.signal, () => undefined);
    ctrl.abort();
    await expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
    work.reject(new Error('late'));
    await Promise.resolve();
  });

  it('throwIfAborted', () => {
    expect(() => throwIfAborted(undefined)).not.toThrow();
    const ctrl = new AbortController();
    expect(() => throwIfAborted(ctrl.signal)).not.toThrow();
    ctrl.abort();
    expect(() => throwIfAborted(ctrl.signal)).toThrow(expect.objectContaining({ name: 'AbortError' }) as Error);
  });
});
