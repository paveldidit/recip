/**
 * Intermediate format produced by EVERY import path (worker extractors, OCR,
 * manual entry, file import, later AI). It always runs through the same
 * client pipeline: parse → match → classify → image → review → save.
 */
export interface ImportedIngredientLine {
  text: string;
  group?: string;
  /** The amount in `text` was guessed (OCR), see RecipeIngredient.amountUncertain. */
  amountUncertain?: boolean;
}

/**
 * Photo of a cooking step as delivered by an import source (decision 141).
 * `step` is the index into `ImportedRecipe.steps` as delivered (empty steps that the pipeline
 * drops later are accounted for by `importedStepImages()`). `url` is an absolute http(s) URL
 * that the public recipe page itself shows; the app loads it through the worker (GET /image).
 */
export interface ImportedStepImage {
  step: number;
  url: string;
}

export interface ImportedRecipe {
  title: string;
  description?: string;
  sourceUrl?: string;
  sourceName?: string;
  /** Detected language if known. */
  language?: 'de' | 'en';
  /** Absolute image URL from JSON-LD `image` or og:image. */
  imageUrl?: string;
  servings?: number;
  /** Original yield text, e.g. "4 Portionen" or "Makes 12 cookies". */
  servingsText?: string;
  prepTimeMin?: number;
  cookTimeMin?: number;
  totalTimeMin?: number;
  ingredients: ImportedIngredientLine[];
  steps: string[];
  /** Optional photos of single steps, at most one per step. Sources without step photos leave it out. */
  stepImages?: ImportedStepImage[];
  /** Hints from the source, e.g. recipeCuisine, recipeCategory, keywords. */
  cuisineHints?: string[];
  categoryHints?: string[];
  keywords?: string[];
  /**
   * Set by the source beyond doubt and used as they are, instead of what the classifiers find: ids of one
   * cuisine and of meal types. Only the AI-chat import fills them (decision 282).
   */
  cuisine?: string;
  mealType?: string[];
  /** Id of the extractor / provider that produced this recipe. */
  extractor: string;
  warnings?: string[];
}

/** Response of the worker's POST /import endpoint. */
export type ImportResponse =
  | { ok: true; recipe: ImportedRecipe }
  | { ok: false; error: ImportErrorCode; message?: string; redirect?: 'screenshot' };

export type ImportErrorCode =
  | 'invalid-url'
  | 'fetch-failed'
  | 'not-html'
  | 'no-recipe-found'
  | 'blocked-host'
  | 'unauthorized'
  | 'rate-limited'
  | 'unsupported-source';
