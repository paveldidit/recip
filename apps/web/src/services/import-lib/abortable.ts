/**
 * Cancellation helpers for work that cannot be cancelled itself (decision 241), e.g. loading the
 * OCR engine. Browser-free; uses only the standard AbortSignal/DOMException.
 */

/** The error a cancel produces (same name as fetch's, so callers can treat both alike). */
export function abortError(): DOMException {
  return new DOMException('aborted', 'AbortError');
}

/** Throws an AbortError when the signal is already aborted. */
export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw abortError();
}

/**
 * Waits for `work`, but rejects with an AbortError as soon as `signal` aborts (or right away if it
 * already is). The work itself keeps running; when it still finishes after the cancel, `onLate`
 * receives its result so it can be cleaned up (e.g. a worker terminated). A late failure is ignored.
 */
export function abortable<T>(work: Promise<T>, signal: AbortSignal | undefined, onLate?: (value: T) => void): Promise<T> {
  if (!signal) return work;
  const late = () => {
    work.then(
      (value) => onLate?.(value),
      () => undefined,
    );
  };
  if (signal.aborted) {
    late();
    return Promise.reject(abortError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      late();
      reject(abortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
