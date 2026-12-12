import { pageStructureReport } from '@recip/shared';
import { inspectViaWorker } from '../adapters/import/worker-client';
import { extractLinks } from './import-lib/links';

/**
 * Developer tool (Settings → Entwickler): the structure of a recipe page – which data blocks it has and
 * the names and types of their fields, never their values. See docs/extending/page-structure.md.
 */
export type StructureResult = { ok: true; report: string } | { ok: false; error: 'no-input' | 'worker-not-configured' | 'unauthorized' | 'network' | 'worker-outdated' | 'failed'; detail?: string };

/** Pasted page source: evaluated on this device only. */
export function structureFromSource(html: string): StructureResult {
  if (!html.trim()) return { ok: false, error: 'no-input' };
  return { ok: true, report: pageStructureReport(html, { origin: 'pasted page source' }) };
}

/** A link: the own import worker loads the page once and returns only the structure. */
export async function structureFromUrl(text: string): Promise<StructureResult> {
  const url = extractLinks(text).urls[0];
  if (!url) return { ok: false, error: 'no-input' };
  const r = await inspectViaWorker(url);
  if (r.ok) return r;
  if (r.error === 'worker-not-configured' || r.error === 'unauthorized' || r.error === 'network' || r.error === 'worker-outdated') return { ok: false, error: r.error };
  return { ok: false, error: 'failed', detail: [r.error, r.message].filter(Boolean).join(': ') };
}
