import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import { AiError, ClaudeModel, type AiJsonRequest, type AiModel } from '../src/ai/claude';
import { toImportedRecipe } from '../src/ai/normalize';
import { AI_CAPABILITIES, handleAi } from '../src/routes/ai';
import { resetMemoryLimiter, AI_LIMIT } from '../src/lib/rate-limit';

const ENV: Env = { RECIP_KEY: 'k', AI_API_KEY: 'test' };

class FakeModel implements AiModel {
  calls: AiJsonRequest[] = [];
  constructor(private answer: unknown | (() => unknown)) {}
  async json(req: AiJsonRequest): Promise<unknown> {
    this.calls.push(req);
    return typeof this.answer === 'function' ? (this.answer as () => unknown)() : this.answer;
  }
}

const RECIPE = {
  title: 'Linsensalat',
  description: null,
  language: 'de',
  servings: 2,
  servingsText: null,
  prepTimeMin: 15,
  cookTimeMin: null,
  totalTimeMin: null,
  ingredients: [
    { text: '200 g Linsen', group: null },
    { text: '1 Gurke', group: null },
    { text: '  ', group: null },
  ],
  steps: ['Linsen kochen.', 'Alles mischen.'],
  cuisineHints: [],
  keywords: ['schnell'],
};

const call = (path: string, body: unknown, model: AiModel | undefined, method = 'POST') =>
  handleAi(
    new Request('https://w.test' + path, {
      method,
      headers: { 'x-recip-key': 'k', 'content-type': 'application/json' },
      ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
    }),
    model ? ENV : { RECIP_KEY: 'k' },
    new URL('https://w.test' + path),
    model,
  );

const PNG = btoa('fake-image-bytes');

beforeEach(() => resetMemoryLimiter());

describe('/ai/capabilities', () => {
  it('lists all capabilities when a key is set', async () => {
    const r = await call('/ai/capabilities', null, new FakeModel({}), 'GET');
    expect(await r.json()).toEqual({ ok: true, capabilities: AI_CAPABILITIES });
  });
  it('is empty without key – app hides all AI buttons', async () => {
    const r = await call('/ai/capabilities', null, undefined, 'GET');
    expect(await r.json()).toEqual({ ok: true, capabilities: [] });
  });
  it('other routes answer 501 without key', async () => {
    const r = await call('/ai/substitutions', { ingredient: 'Schmand' }, undefined);
    expect(r.status).toBe(501);
  });
});

describe('/ai/recipe-from-images', () => {
  it('returns an ImportedRecipe and drops empty lines', async () => {
    const m = new FakeModel(RECIPE);
    const r = await call('/ai/recipe-from-images', { images: [{ mediaType: 'image/png', data: PNG }] }, m);
    expect(r.status).toBe(200);
    const body = (await r.json()) as { ok: boolean; recipe: { ingredients: unknown[]; extractor: string; servings: number } };
    expect(body.recipe.ingredients).toEqual([{ text: '200 g Linsen' }, { text: '1 Gurke' }]);
    expect(body.recipe.extractor).toBe('ai-images');
    expect(body.recipe.servings).toBe(2);
    expect(m.calls[0]!.images).toHaveLength(1);
  });
  it('rejects bad images without calling the model', async () => {
    const m = new FakeModel(RECIPE);
    for (const images of [[], [{ mediaType: 'text/html', data: PNG }], [{ mediaType: 'image/png', data: 'not base64!' }]]) {
      expect((await call('/ai/recipe-from-images', { images }, m)).status).toBe(400);
    }
    expect(m.calls).toHaveLength(0);
  });
  it('422 when the images contain no recipe', async () => {
    const r = await call(
      '/ai/recipe-from-images',
      { images: [{ mediaType: 'image/jpeg', data: PNG }] },
      new FakeModel({ ...RECIPE, title: '', ingredients: [], steps: [] }),
    );
    expect(r.status).toBe(422);
    expect(await r.json()).toMatchObject({ error: 'no-recipe-found' });
  });
});

describe('/ai/fix-import', () => {
  it('keeps source url and image from the input', async () => {
    const r = await call(
      '/ai/fix-import',
      { recipe: { title: 'x', ingredients: [{ text: '200gLinsen' }], steps: [], extractor: 'ocr', sourceUrl: 'https://example.org/r', imageUrl: 'https://example.org/i.jpg' } },
      new FakeModel(RECIPE),
    );
    const body = (await r.json()) as { recipe: Record<string, unknown> };
    expect(body.recipe).toMatchObject({ title: 'Linsensalat', extractor: 'ocr', sourceUrl: 'https://example.org/r', imageUrl: 'https://example.org/i.jpg' });
  });
});

describe('/ai/substitutions + leftovers + classify', () => {
  it('returns trimmed suggestions', async () => {
    const m = new FakeModel({ suggestions: [' Joghurt (1:1) ', '', 'Crème fraîche'] });
    const r = await call('/ai/substitutions', { ingredient: 'Schmand', recipeTitle: 'Gulasch' }, m);
    expect(await r.json()).toEqual({ ok: true, suggestions: ['Joghurt (1:1)', 'Crème fraîche'] });
    expect(m.calls[0]!.effort).toBe('low');
  });
  it('validates leftovers input', async () => {
    expect((await call('/ai/recipes-from-leftovers', { ingredients: [] }, new FakeModel({}))).status).toBe(400);
    const r = await call('/ai/recipes-from-leftovers', { ingredients: ['Zucchini', 'Feta'] }, new FakeModel({ recipes: [RECIPE, { title: '' }] }));
    const body = (await r.json()) as { recipes: { extractor: string }[] };
    expect(body.recipes).toHaveLength(1);
    expect(body.recipes[0]!.extractor).toBe('ai-leftovers');
  });
  it('classify only passes known values', async () => {
    const r = await call(
      '/ai/classify',
      { recipe: { title: 'Linsensalat', ingredients: [{ text: 'Linsen' }], steps: [] } },
      new FakeModel({ diet: 'vegan', cuisine: 'italian', temperature: 'lukewarm', mealType: ['salad'], tags: [] }),
    );
    expect(await r.json()).toEqual({ ok: true, suggestion: { diet: 'vegan', cuisine: 'italian', mealType: ['salad'] } });
  });
});

describe('errors and limits', () => {
  it('maps a refusal to 422 ai-refused', async () => {
    const m = new FakeModel(() => {
      throw new AiError('ai-refused');
    });
    const r = await call('/ai/substitutions', { ingredient: 'Ei' }, m);
    expect(r.status).toBe(422);
    expect(await r.json()).toMatchObject({ error: 'ai-refused' });
  });
  it('rate-limits AI calls separately', async () => {
    const m = new FakeModel({ suggestions: [] });
    for (let i = 0; i < AI_LIMIT; i++) expect((await call('/ai/substitutions', { ingredient: 'Ei' }, m)).status).toBe(200);
    expect((await call('/ai/substitutions', { ingredient: 'Ei' }, m)).status).toBe(429);
  });
  it('rejects invalid JSON', async () => {
    const r = await handleAi(
      new Request('https://w.test/ai/substitutions', { method: 'POST', body: '{nope' }),
      ENV,
      new URL('https://w.test/ai/substitutions'),
      new FakeModel({}),
    );
    expect(r.status).toBe(400);
  });
});

describe('toImportedRecipe', () => {
  it('ignores implausible numbers', () => {
    const r = toImportedRecipe({ ...RECIPE, servings: -3, prepTimeMin: 1e9 });
    expect(r?.servings).toBeUndefined();
    expect(r?.prepTimeMin).toBeUndefined();
  });
  it('returns undefined for garbage', () => {
    expect(toImportedRecipe('x')).toBeUndefined();
    expect(toImportedRecipe({ title: 'nur Titel', ingredients: [], steps: [] })).toBeUndefined();
  });
});

describe('ClaudeModel (HTTP mocked)', () => {
  const message = (over: Record<string, unknown>) =>
    new Response(
      JSON.stringify({
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-opus-5-5',
        content: [{ type: 'text', text: '{"suggestions":["Joghurt"]}' }],
        stop_reason: 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
        ...over,
      }),
      { headers: { 'content-type': 'application/json' } },
    );
  const req: AiJsonRequest = { system: 's', text: 't', schema: { type: 'object' }, effort: 'low', maxTokens: 100 };

  it('sends structured-output + fallback request and parses JSON', async () => {
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => message({}));
    const out = await new ClaudeModel('key', undefined, f as unknown as typeof fetch).json(req);
    expect(out).toEqual({ suggestions: ['Joghurt'] });
    const init = f.mock.calls[0]![1]!;
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: 'claude-opus-5-5',
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: { type: 'object' } } },
    });
    expect(new Headers(init.headers).get('anthropic-beta')).toContain('server-side-fallback-2026-07-01');
  });
  it('throws ai-refused on refusal', async () => {
    const f = vi.fn(async () => message({ stop_reason: 'refusal', content: [] }));
    await expect(new ClaudeModel('key', undefined, f as unknown as typeof fetch).json(req)).rejects.toMatchObject({ code: 'ai-refused' });
  });
  it('maps 401 to ai-auth', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'x' } }), { status: 401 }));
    await expect(new ClaudeModel('key', undefined, f as unknown as typeof fetch).json(req)).rejects.toMatchObject({ code: 'ai-auth' });
  });
});
