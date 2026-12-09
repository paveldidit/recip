import type { SyncErrorKind } from '@recip/shared';
import { SyncError, findUrl } from '@recip/shared';
import { getLocal, setLocal } from '../data/kv';
import { GitHubSyncAdapter } from '../adapters/sync/github';
import { reconfigureSync } from '../adapters/sync/controller';
import { useLive } from './live';
import { db } from '../data/db';

/**
 * Sync + import-service configuration, the "second device" setup string and
 * onboarding state. Secrets stay on the device (kv) – the UI never reads the
 * token back, it only knows whether one is stored.
 */

export const DEFAULT_REPO = 'recip-data';
export const DEFAULT_BRANCH = 'main';
const SETUP_PREFIX = 'recip-setup:';

export interface SyncSettingsInput {
  owner: string;
  repo: string;
  branch: string;
  /** Empty = keep the stored token. */
  token: string;
}

export interface SyncSettingsView {
  owner: string;
  repo: string;
  branch: string;
  hasToken: boolean;
}

export function useSyncSettings(): SyncSettingsView | null | undefined {
  return useLive(async () => {
    await db.kv.get('sync');
    const s = await getLocal('sync');
    return s ? { owner: s.owner, repo: s.repo, branch: s.branch, hasToken: !!s.token } : null;
  }, []);
}

async function resolveInput(input: SyncSettingsInput) {
  const prev = await getLocal('sync');
  const token = input.token.trim() || prev?.token || '';
  return {
    provider: 'github' as const,
    owner: input.owner.trim(),
    repo: input.repo.trim() || DEFAULT_REPO,
    branch: input.branch.trim() || DEFAULT_BRANCH,
    token,
  };
}

export function isSyncInputComplete(input: SyncSettingsInput, hasStoredToken: boolean): boolean {
  return !!input.owner.trim() && !!(input.token.trim() || hasStoredToken);
}

export async function saveSyncSettings(input: SyncSettingsInput): Promise<void> {
  const cfg = await resolveInput(input);
  if (!cfg.owner || !cfg.token) throw new Error('incomplete');
  await setLocal('sync', cfg);
  await reconfigureSync();
}

export async function disableSync(): Promise<void> {
  await setLocal('sync', undefined);
  await reconfigureSync();
}

export type ConnectionTest =
  | { ok: true; empty: boolean; publicRepo: boolean; canPush?: boolean }
  | { ok: false; kind: SyncErrorKind; message: string };

/** "Verbindung testen": repo reachable with this token? Private? Writable? Empty? */
export async function testSyncConnection(input: SyncSettingsInput): Promise<ConnectionTest> {
  const cfg = await resolveInput(input);
  const adapter = new GitHubSyncAdapter(cfg);
  try {
    const info = await adapter.repoInfo();
    const snap = await adapter.fetchSnapshot();
    const empty = snap !== 'unchanged' && snap.version === '';
    return { ok: true, empty, publicRepo: !info.private, ...(info.canPush !== undefined ? { canPush: info.canPush } : {}) };
  } catch (e) {
    const err = e instanceof SyncError ? e : new SyncError('unknown', String(e));
    return { ok: false, kind: err.kind, message: err.message };
  }
}

// ---------- setup string (QR code / copy & paste) ----------

export interface SetupPayload {
  v: 1;
  owner: string;
  repo: string;
  branch: string;
  token: string;
  workerUrl?: string;
  workerKey?: string;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeSetupString(p: SetupPayload): string {
  return SETUP_PREFIX + toBase64Url(JSON.stringify(p));
}

/** Parses `recip-setup:<base64url(JSON)>`; undefined if invalid. Whitespace is ignored. */
export function parseSetupString(raw: string): SetupPayload | undefined {
  const s = raw.replace(/\s+/g, '');
  if (!s.startsWith(SETUP_PREFIX)) return undefined;
  try {
    const p = JSON.parse(fromBase64Url(s.slice(SETUP_PREFIX.length))) as Partial<SetupPayload>;
    if (p.v !== 1 || !p.owner || !p.repo || !p.token) return undefined;
    return {
      v: 1,
      owner: String(p.owner),
      repo: String(p.repo),
      branch: String(p.branch || DEFAULT_BRANCH),
      token: String(p.token),
      ...(p.workerUrl ? { workerUrl: String(p.workerUrl) } : {}),
      ...(p.workerKey ? { workerKey: String(p.workerKey) } : {}),
    };
  } catch {
    return undefined;
  }
}

/** Setup string of this device (undefined if sync is not configured). Contains the token! */
export async function buildSetupString(): Promise<string | undefined> {
  const s = await getLocal('sync');
  if (!s?.token) return undefined;
  const w = await getLocal('worker');
  return encodeSetupString({
    v: 1,
    owner: s.owner,
    repo: s.repo,
    branch: s.branch,
    token: s.token,
    ...(w?.url ? { workerUrl: w.url, workerKey: w.key } : {}),
  });
}

/** Applies a scanned/pasted setup string and runs the first sync. Returns false if invalid. */
export async function applySetupString(raw: string): Promise<boolean> {
  const p = parseSetupString(raw);
  if (!p) return false;
  await setLocal('sync', { provider: 'github', owner: p.owner, repo: p.repo, branch: p.branch, token: p.token });
  if (p.workerUrl && p.workerKey) await setLocal('worker', { url: p.workerUrl, key: p.workerKey });
  await reconfigureSync();
  return true;
}

// ---------- import worker ----------

export interface WorkerSettingsView {
  url: string;
  hasKey: boolean;
}

export function useWorkerSettings(): WorkerSettingsView | null | undefined {
  return useLive(async () => {
    await db.kv.get('worker');
    const w = await getLocal('worker');
    return w ? { url: w.url, hasKey: !!w.key } : null;
  }, []);
}

/** Worker address as typed or pasted ("recip.example.workers.dev", text with a link) → https URL. */
export function cleanWorkerUrl(url: string): string {
  return findUrl(url) ?? url.trim();
}

export async function saveWorkerSettings(url: string, key: string): Promise<void> {
  const prev = await getLocal('worker');
  const k = key.trim() || prev?.key || '';
  const clean = cleanWorkerUrl(url);
  await setLocal('worker', clean ? { url: clean, key: k } : undefined);
}

export async function removeWorkerSettings(): Promise<void> {
  await setLocal('worker', undefined);
}

export type WorkerTest = 'ok' | 'unauthorized' | 'failed';

/**
 * Tests the import worker: GET /health (reachable), then an authenticated
 * request to /ai/capabilities – it answers 401 for a wrong key, 503 when the
 * worker has no key configured, and 501 "ai-not-configured" when the key is right.
 */
export async function testWorker(url: string, key: string): Promise<WorkerTest> {
  const prev = await getLocal('worker');
  const k = key.trim() || prev?.key || '';
  const clean = cleanWorkerUrl(url);
  const base = clean.endsWith('/') ? clean : `${clean}/`;
  try {
    const health = await fetch(new URL('health', base));
    if (!health.ok) return 'failed';
    const res = await fetch(new URL('ai/capabilities', base), { headers: { 'x-recip-key': k } });
    if (res.status === 401 || res.status === 403 || res.status === 503) return 'unauthorized';
    return res.status === 429 || res.ok || res.status === 501 || res.status === 404 ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

// ---------- onboarding ----------

export function useOnboardingDone(): boolean | undefined {
  return useLive(async () => {
    await db.kv.get('onboardingDone');
    return !!(await getLocal('onboardingDone'));
  }, []);
}

/** Fresh read (the live hook can lag one tick behind a just-finished onboarding). */
export async function isOnboardingDone(): Promise<boolean> {
  return !!(await getLocal('onboardingDone'));
}

export async function completeOnboarding(): Promise<void> {
  await setLocal('onboardingDone', true);
}
