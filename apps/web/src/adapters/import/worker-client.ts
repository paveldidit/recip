import type { ImportResponse } from '@recip/shared';
import { getLocal } from '../../data/kv';

/**
 * Client for the Cloudflare import worker. URL + secret key come from local
 * settings (transferred via the setup QR code). Signatures frozen.
 */
export interface WorkerConfig {
  url: string;
  key: string;
}

export async function getWorkerConfig(): Promise<WorkerConfig | undefined> {
  return getLocal('worker');
}

export async function importFromUrl(url: string, cfg?: WorkerConfig): Promise<ImportResponse> {
  const c = cfg ?? (await getWorkerConfig());
  if (!c) return { ok: false, error: 'unauthorized', message: 'worker-not-configured' };
  let res: Response;
  try {
    res = await fetch(new URL('import', c.url.endsWith('/') ? c.url : c.url + '/'), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-recip-key': c.key },
      body: JSON.stringify({ url }),
    });
  } catch {
    return { ok: false, error: 'fetch-failed', message: 'network' };
  }
  if (res.status === 401) return { ok: false, error: 'unauthorized' };
  if (res.status === 429) return { ok: false, error: 'rate-limited' };
  try {
    return (await res.json()) as ImportResponse;
  } catch {
    return { ok: false, error: 'fetch-failed', message: `HTTP ${res.status}` };
  }
}

/** Loads a remote image through the worker's /image proxy (CORS). */
export async function fetchImageViaWorker(imageUrl: string, cfg?: WorkerConfig): Promise<Blob | undefined> {
  const c = cfg ?? (await getWorkerConfig());
  if (!c) return undefined;
  const u = new URL('image', c.url.endsWith('/') ? c.url : c.url + '/');
  u.searchParams.set('url', imageUrl);
  try {
    const res = await fetch(u, { headers: { 'x-recip-key': c.key } });
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return blob.type.startsWith('image/') ? blob : undefined;
  } catch {
    return undefined;
  }
}

export type InspectResult = { ok: true; report: string } | { ok: false; error: string; message?: string };

/** Structure report of one page via the worker's POST /inspect (developer tool, no page content). */
export async function inspectViaWorker(url: string, cfg?: WorkerConfig): Promise<InspectResult> {
  const c = cfg ?? (await getWorkerConfig());
  if (!c) return { ok: false, error: 'worker-not-configured' };
  let res: Response;
  try {
    res = await fetch(new URL('inspect', c.url.endsWith('/') ? c.url : c.url + '/'), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-recip-key': c.key },
      body: JSON.stringify({ url }),
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  if (res.status === 401) return { ok: false, error: 'unauthorized' };
  if (res.status === 404) return { ok: false, error: 'worker-outdated' };
  try {
    return (await res.json()) as InspectResult;
  } catch {
    return { ok: false, error: 'fetch-failed', message: `HTTP ${res.status}` };
  }
}
