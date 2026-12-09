import type { AiCapability } from '@recip/shared';
import type { Env } from '../env';
import { AiError, modelFromEnv, type AiImage, type AiModel } from '../ai/claude';
import { recipeFromBody, toClassification, toImportedRecipe } from '../ai/normalize';
import { classificationSchema, recipeListSchema, recipeSchema, substitutionsSchema } from '../ai/schemas';
import { allowAiRequest } from '../lib/rate-limit';

/**
 * `/ai/*` – Claude-backed helpers (see docs/extending/enable-ai.md). Only active
 * when the worker secret `AI_API_KEY` is set; the key never reaches the app.
 * Every route returns data in the app's own formats (ImportedRecipe …) so the
 * normal import pipeline (parse → match → classify → review) still applies.
 */

export const AI_CAPABILITIES: AiCapability[] = [
  'recipe-from-images',
  'fix-import',
  'substitutions',
  'recipes-from-leftovers',
  'classify',
];

const MAX_JSON_BYTES = 64 * 1024;
const MAX_IMAGE_BODY_BYTES = 14 * 1024 * 1024;
const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const IMAGE_TYPES = new Set<AiImage['mediaType']>(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const RECIPE_RULES = `Output rules for every recipe:
- Keep the recipe's original language (German or English) and set "language" accordingly.
- One ingredient per entry, written as a normal recipe line with amount, unit and name, e.g. "200 g Mehl", "1 EL Olivenöl", "2 cups flour", "Salz". Do not convert units.
- Use "group" only when the source groups ingredients (e.g. "Für den Teig"), otherwise null.
- Steps: one entry per step, without numbering.
- Times in minutes; null if unknown. Do not invent values you cannot see.`;

const json = (body: unknown, status = 200) => Response.json(body, { status });
const fail = (error: string, status: number, message?: string) =>
  json({ ok: false, error, ...(message ? { message } : {}) }, status);

async function readJson(req: Request, maxBytes: number): Promise<unknown> {
  const len = Number(req.headers.get('content-length') ?? '0');
  if (len > maxBytes) throw new RangeError('too large');
  const text = await req.text();
  if (text.length > maxBytes) throw new RangeError('too large');
  return JSON.parse(text) as unknown;
}

function parseImages(v: unknown): AiImage[] | undefined {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_IMAGES) return undefined;
  const out: AiImage[] = [];
  for (const item of v) {
    const { mediaType, data } = (item ?? {}) as { mediaType?: unknown; data?: unknown };
    if (typeof mediaType !== 'string' || !IMAGE_TYPES.has(mediaType as AiImage['mediaType'])) return undefined;
    if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return undefined;
    if ((data.length * 3) / 4 > MAX_IMAGE_BYTES) return undefined;
    out.push({ mediaType: mediaType as AiImage['mediaType'], data });
  }
  return out;
}

const cleanList = (v: unknown, maxItems: number, maxLen: number): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const list = v
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.trim().slice(0, maxLen))
    .filter(Boolean);
  return list.length && list.length <= maxItems ? list : undefined;
};

async function route(path: string, body: unknown, model: AiModel): Promise<Response> {
  const b = (body ?? {}) as Record<string, unknown>;
  switch (path) {
    case '/ai/recipe-from-images': {
      const images = parseImages(b.images);
      if (!images) return fail('invalid-input', 400, `1–${MAX_IMAGES} images (jpeg/png/webp/gif, base64)`);
      const raw = await model.json({
        system: `You transcribe recipes from screenshots or photos for a private recipe app. The images are consecutive parts of ONE recipe (e.g. several screenshots of a recipe app). Combine them, skip duplicated overlap, ignore app UI, ads and comments.\n${RECIPE_RULES}\nIf the images contain no recipe, return an empty title, no ingredients and no steps.`,
        text: 'Transcribe this recipe.',
        images,
        schema: recipeSchema,
        effort: 'medium',
        maxTokens: 12_000,
      });
      const recipe = toImportedRecipe(raw, 'ai-images');
      return recipe ? json({ ok: true, recipe }) : fail('no-recipe-found', 422);
    }
    case '/ai/fix-import': {
      const input = recipeFromBody(b.recipe);
      if (!input) return fail('invalid-input', 400, 'recipe with title and ingredients or steps');
      const raw = await model.json({
        system: `You clean up recipes that were imported automatically (web pages, OCR). Fix OCR errors, split merged lines, merge lines that were broken apart, remove junk (ads, "Jump to recipe", ratings), and fill fields that are clearly stated in the text. Never invent ingredients, amounts or steps.\n${RECIPE_RULES}`,
        text: `Clean up this imported recipe (JSON):\n${JSON.stringify(input)}`,
        schema: recipeSchema,
        effort: 'medium',
        maxTokens: 12_000,
      });
      const recipe = toImportedRecipe(raw, input.extractor);
      if (!recipe) return fail('ai-failed', 502);
      // Keep what the model cannot know.
      for (const k of ['sourceUrl', 'sourceName', 'imageUrl', 'categoryHints'] as const) {
        if (input[k] !== undefined) (recipe as unknown as Record<string, unknown>)[k] = input[k];
      }
      return json({ ok: true, recipe });
    }
    case '/ai/substitutions': {
      const ingredient = typeof b.ingredient === 'string' ? b.ingredient.trim().slice(0, 100) : '';
      const recipeTitle = typeof b.recipeTitle === 'string' ? b.recipeTitle.trim().slice(0, 200) : '';
      if (!ingredient) return fail('invalid-input', 400, 'ingredient');
      const raw = await model.json({
        system:
          'You suggest ingredient substitutions for home cooks in Germany. Answer in German. Give 2–4 short, practical suggestions (max. 12 words each), each with the replacement and, if needed, the amount ratio, e.g. "Joghurt statt Schmand (1:1)". Prefer ingredients found in a typical German supermarket.',
        text: recipeTitle ? `Ingredient: ${ingredient}\nRecipe: ${recipeTitle}` : `Ingredient: ${ingredient}`,
        schema: substitutionsSchema,
        effort: 'low',
        maxTokens: 2_000,
      });
      const list = (raw as { suggestions?: unknown })?.suggestions;
      const suggestions = Array.isArray(list)
        ? list.filter((s): s is string => typeof s === 'string' && !!s.trim()).map((s) => s.trim().slice(0, 160)).slice(0, 4)
        : [];
      return json({ ok: true, suggestions });
    }
    case '/ai/recipes-from-leftovers': {
      const ingredients = cleanList(b.ingredients, 15, 60);
      if (!ingredients) return fail('invalid-input', 400, '1–15 ingredients');
      const raw = await model.json({
        system: `You invent simple, realistic home-cooking recipes in German that use up leftover ingredients. Use as many of the given ingredients as sensible, plus only common pantry staples (salt, pepper, oil, butter, flour, sugar, onions, garlic, spices). Write exactly 3 different recipes, each for 2 servings, with amounts for every ingredient.\n${RECIPE_RULES}`,
        text: `Leftovers: ${ingredients.join(', ')}`,
        schema: recipeListSchema,
        effort: 'medium',
        maxTokens: 16_000,
      });
      const list = (raw as { recipes?: unknown })?.recipes;
      const recipes = Array.isArray(list)
        ? list.map((r) => toImportedRecipe(r, 'ai-leftovers')).filter((r) => !!r).slice(0, 3)
        : [];
      return json({ ok: true, recipes });
    }
    case '/ai/classify': {
      const input = recipeFromBody(b.recipe);
      if (!input) return fail('invalid-input', 400, 'recipe');
      const raw = await model.json({
        system:
          'You classify recipes. diet: the strictest diet the recipe satisfies (vegan < vegetarian < pescatarian < meat). temperature: whether the dish is served hot or cold. cuisine and mealType: pick from the allowed values; null or empty if unsure. tags: up to 5 short German tags (e.g. "schnell", "Meal-Prep").',
        text: JSON.stringify({ title: input.title, ingredients: input.ingredients.map((i) => i.text), steps: input.steps }),
        schema: classificationSchema,
        effort: 'low',
        maxTokens: 2_000,
      });
      return json({ ok: true, suggestion: toClassification(raw) });
    }
  }
  return fail('not-found', 404);
}

export async function handleAi(
  req: Request,
  env: Env,
  url: URL,
  model: AiModel | undefined = modelFromEnv(env),
): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/ai/capabilities' && req.method === 'GET') {
    return json({ ok: true, capabilities: model ? AI_CAPABILITIES : [] });
  }
  if (!model) return fail('ai-not-configured', 501);
  if (req.method !== 'POST') return fail('not-found', 404);
  if (!(await allowAiRequest(req, env))) return fail('rate-limited', 429, 'too many AI requests');

  let body: unknown;
  try {
    body = await readJson(req, path === '/ai/recipe-from-images' ? MAX_IMAGE_BODY_BYTES : MAX_JSON_BYTES);
  } catch (e) {
    return e instanceof RangeError ? fail('invalid-input', 413, 'body too large') : fail('invalid-input', 400, 'invalid JSON body');
  }
  try {
    return await route(path, body, model);
  } catch (e) {
    if (e instanceof AiError) {
      const status = e.code === 'ai-refused' ? 422 : e.code === 'ai-rate-limited' ? 429 : 502;
      return fail(e.code, status);
    }
    return fail('ai-failed', 502);
  }
}
