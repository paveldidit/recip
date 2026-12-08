/**
 * An import path in the client (URL, bulk, screenshot/OCR, manual, file, later AI).
 * Each provider has its own screen; all of them produce `ImportedRecipe`s that
 * are handed to the shared import pipeline.
 */
export interface ImportProvider {
  id: string;
  /** German label. */
  label: string;
  description: string;
  /** lucide icon name. */
  icon: string;
  /** Hash route of the provider's screen. */
  route: string;
  order?: number;
  /** e.g. AI providers only when the AI service is configured. */
  isAvailable?(): boolean | Promise<boolean>;
}
