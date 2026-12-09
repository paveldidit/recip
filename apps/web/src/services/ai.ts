import type { AiCapability, AiService, ImportedRecipe, Recipe } from '@recip/shared';
import { useEffect, useState } from 'react';
import { AiRequestError, WorkerAiService, type AiErrorCode } from '../adapters/ai/worker-ai';
import { getWorkerConfig } from '../adapters/import/worker-client';
import { useLive } from './live';
import { saveImportedRecipe } from './import';

export { AiRequestError, type AiErrorCode };

/** Review hint for recipes the AI wrote or transcribed. */
export const AI_ISSUE = 'ai-unchecked';

/**
 * AI runs through the import worker (`/ai/*`). Without the worker secret
 * AI_API_KEY the worker reports no capabilities and the UI shows no AI buttons.
 */
export let ai: AiService = new WorkerAiService();

export function setAiService(s: AiService) {
  ai = s;
}

/** true if the capability is available – use to show/hide AI buttons. */
export function useAiCapability(cap: AiCapability): boolean {
  const cfg = useLive(() => getWorkerConfig(), []);
  const cfgKey = cfg ? `${cfg.url}\n${cfg.key}` : '';
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!cfgKey) {
      setOk(false);
      return;
    }
    void ai.capabilities().then((caps) => alive && setOk(caps.includes(cap)));
    return () => {
      alive = false;
    };
  }, [cap, cfgKey]);
  return ok;
}

export function aiErrorCode(e: unknown): AiErrorCode {
  return e instanceof AiRequestError ? e.code : 'failed';
}

/** Screenshots → Claude → normal import pipeline → inbox. */
export async function importRecipeFromImages(images: Blob[], opts: { image?: Blob } = {}): Promise<Recipe> {
  const imported = await ai.recipeFromImages(images);
  return saveImportedRecipe(imported, { extraIssues: [AI_ISSUE], ...(opts.image ? { imageBlob: opts.image } : {}) });
}

/** AI recipe ideas for leftovers; nothing is saved until the user picks one. */
export function leftoverIdeas(ingredients: string[]): Promise<ImportedRecipe[]> {
  return ai.recipesFromLeftovers(ingredients);
}

/** Saves one AI idea into the inbox so it can be reviewed like any import. */
export function saveAiIdea(recipe: ImportedRecipe): Promise<Recipe> {
  return saveImportedRecipe(recipe, { extraIssues: [AI_ISSUE] });
}

export function substitutionsFor(ingredient: string, recipeTitle?: string): Promise<string[]> {
  return ai.substitutions(ingredient, recipeTitle);
}
