import { beforeEach, describe, expect, it, vi } from 'vitest';

// tesseract.js replaced: the test decides when loading and recognising finish.
const createWorker = vi.fn();
vi.mock('tesseract.js', () => ({ createWorker: (...args: unknown[]) => createWorker(...args) }));

import { recognizeImageLines, setOcrEngine } from './ocr';

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function fakeWorker(recognize: () => Promise<unknown>) {
  return { recognize: vi.fn(recognize), terminate: vi.fn(() => Promise.resolve()) };
}

const image = new Blob(['x'], { type: 'image/png' });
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('tesseract engine cancel (decision 241)', () => {
  beforeEach(() => {
    createWorker.mockReset();
    setOcrEngine(undefined);
  });

  it('does not load anything when the signal is already aborted', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(recognizeImageLines([image], undefined, ctrl.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(createWorker).not.toHaveBeenCalled();
  });

  it('a cancel while the engine loads rejects at once; the late worker is terminated', async () => {
    const loading = deferred<ReturnType<typeof fakeWorker>>();
    createWorker.mockReturnValue(loading.promise);
    const ctrl = new AbortController();
    const running = recognizeImageLines([image], undefined, ctrl.signal);
    await vi.waitFor(() => expect(createWorker).toHaveBeenCalled());
    ctrl.abort();
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    const worker = fakeWorker(() => Promise.resolve({ data: { text: '', blocks: [] } }));
    loading.resolve(worker);
    await vi.waitFor(() => expect(worker.terminate).toHaveBeenCalled());
    expect(worker.recognize).not.toHaveBeenCalled();
  });

  it('a cancel during the recognition rejects at once and terminates the worker', async () => {
    const worker = fakeWorker(() => new Promise(() => undefined));
    createWorker.mockResolvedValue(worker);
    const ctrl = new AbortController();
    const running = recognizeImageLines([image, image], undefined, ctrl.signal);
    await vi.waitFor(() => expect(worker.recognize).toHaveBeenCalledTimes(1));
    ctrl.abort();
    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    expect(worker.terminate).toHaveBeenCalled();
    await tick();
    expect(worker.recognize).toHaveBeenCalledTimes(1);
  });

  it('without a cancel the lines come back and the worker is terminated', async () => {
    const worker = fakeWorker(() => Promise.resolve({ data: { text: 'Erfundene Suppe\n2 Karotten', blocks: [] } }));
    createWorker.mockResolvedValue(worker);
    const pages = await recognizeImageLines([image], undefined, new AbortController().signal);
    expect(pages).toEqual([[{ text: 'Erfundene Suppe' }, { text: '2 Karotten' }]]);
    expect(worker.terminate).toHaveBeenCalled();
  });
});
