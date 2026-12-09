import type { AiCapability, AiService, ClassificationSuggestion, ImportedRecipe } from '@recip/shared';
import { getWorkerConfig, type WorkerConfig } from '../import/worker-client';

/** Stable error codes the UI turns into German messages (i18n `t.ai.errors`). */
export type AiErrorCode =
  | 'not-configured'
  | 'network'
  | 'unauthorized'
  | 'rate-limited'
  | 'no-recipe-found'
  | 'refused'
  | 'failed';

export class AiRequestError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
    this.name = 'AiRequestError';
  }
}

const MAX_SIDE = 1800;

/** Scales an image down and re-encodes it as JPEG so uploads stay small. */
async function toUploadImage(blob: Blob): Promise<{ mediaType: 'image/jpeg'; data: string }> {
  const bmp = await createImageBitmap(blob);
  let out: Blob;
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // transparent PNGs → white, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    out = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', 0.85),
    );
  } finally {
    bmp.close();
  }
  const bytes = new Uint8Array(await out.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { mediaType: 'image/jpeg', data: btoa(bin) };
}

function endpoint(c: WorkerConfig, path: string): URL {
  return new URL(path, c.url.endsWith('/') ? c.url : c.url + '/');
}

function codeFor(status: number, error: unknown): AiErrorCode {
  if (status === 401 || status === 403 || error === 'ai-auth') return 'unauthorized';
  if (status === 429) return 'rate-limited';
  if (error === 'no-recipe-found') return 'no-recipe-found';
  if (error === 'ai-refused') return 'refused';
  if (status === 501) return 'not-configured';
  return 'failed';
}

/**
 * AiService backed by the worker's `/ai/*` routes. The Anthropic key never
 * reaches the app; it only knows the worker URL + reciP key.
 */
export class WorkerAiService implements AiService {
  private cache?: { cfgKey: string; caps: Promise<AiCapability[]> };

  constructor(private config: () => Promise<WorkerConfig | undefined> = getWorkerConfig) {}

  async capabilities(): Promise<AiCapability[]> {
    const c = await this.config();
    if (!c) return [];
    const cfgKey = `${c.url}\n${c.key}`;
    if (this.cache?.cfgKey !== cfgKey) {
      const caps = fetch(endpoint(c, 'ai/capabilities'), { headers: { 'x-recip-key': c.key } })
        .then(async (r) => (r.ok ? (((await r.json()) as { capabilities?: AiCapability[] }).capabilities ?? []) : []))
        .catch(() => [] as AiCapability[]);
      this.cache = { cfgKey, caps };
      // A failed lookup (offline, worker down) is retried next time.
      void caps.then((list) => {
        if (!list.length && this.cache?.caps === caps) this.cache = undefined;
      });
    }
    return this.cache.caps;
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const c = await this.config();
    if (!c) throw new AiRequestError('not-configured');
    let res: Response;
    try {
      res = await fetch(endpoint(c, path), {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-recip-key': c.key },
        body: JSON.stringify(body),
      });
    } catch {
      throw new AiRequestError('network');
    }
    let data: { ok?: boolean; error?: unknown } & Record<string, unknown> = {};
    try {
      data = (await res.json()) as typeof data;
    } catch {
      /* handled below */
    }
    if (!res.ok || !data.ok) throw new AiRequestError(codeFor(res.status, data.error));
    return data as T;
  }

  async recipeFromImages(images: Blob[]): Promise<ImportedRecipe> {
    const payload = await Promise.all(images.map(toUploadImage));
    return (await this.post<{ recipe: ImportedRecipe }>('ai/recipe-from-images', { images: payload })).recipe;
  }

  async fixImport(recipe: ImportedRecipe): Promise<ImportedRecipe> {
    return (await this.post<{ recipe: ImportedRecipe }>('ai/fix-import', { recipe })).recipe;
  }

  async substitutions(ingredientName: string, recipeTitle?: string): Promise<string[]> {
    return (await this.post<{ suggestions: string[] }>('ai/substitutions', { ingredient: ingredientName, recipeTitle }))
      .suggestions;
  }

  async recipesFromLeftovers(ingredients: string[]): Promise<ImportedRecipe[]> {
    return (await this.post<{ recipes: ImportedRecipe[] }>('ai/recipes-from-leftovers', { ingredients })).recipes;
  }

  async classify(recipe: ImportedRecipe): Promise<ClassificationSuggestion> {
    return (await this.post<{ suggestion: ClassificationSuggestion }>('ai/classify', { recipe })).suggestion;
  }
}
