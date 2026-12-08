import { AiUnavailableError, type AiCapability, type AiService } from '@recip/shared';

/** v1: no AI configured. UI hides all AI buttons because capabilities() is empty. */
export class UnavailableAiService implements AiService {
  async capabilities(): Promise<AiCapability[]> {
    return [];
  }
  recipeFromImages(): never {
    throw new AiUnavailableError();
  }
  fixImport(): never {
    throw new AiUnavailableError();
  }
  substitutions(): never {
    throw new AiUnavailableError();
  }
  recipesFromLeftovers(): never {
    throw new AiUnavailableError();
  }
  classify(): never {
    throw new AiUnavailableError();
  }
}
