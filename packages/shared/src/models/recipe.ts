import type { Diet, Language, SyncRecord, Temperature } from './base';

export interface RecipeIngredient {
  /** Original line, e.g. "1 kleine Zucchini, gewürfelt" – always kept. */
  raw: string;
  /** Reference to the ingredient catalog (normalised id). */
  ingredientId?: string;
  /**
   * `ingredientId` was chosen by hand in the editor for this recipe (decision 230). It stays while
   * `raw` is unchanged, even if the catalog would match the line differently.
   */
  ingredientIdManual?: boolean;
  /** Display name of the ingredient as parsed (without amount/unit/note). */
  name?: string;
  amount?: number;
  /** Upper bound for ranges like "2-3". */
  amountMax?: number;
  /** Normalised metric unit id, see config `units` (g, kg, ml, l, EL, TL, Stk, Prise, Bund, Dose, ...). */
  unit?: string;
  /** e.g. "gewürfelt" */
  note?: string;
  group?: string;
  optional?: boolean;
  /**
   * The amount was guessed by the import (e.g. OCR could not read a small fraction and used ½).
   * Shown as "Menge geraten" until the line is changed in the editor.
   */
  amountUncertain?: boolean;
}

/**
 * Photo of one cooking step (decision 140). Files live in the data repo like the cover image:
 * `images/<recipeId>-<hash>.webp` (≤1200 px) + `-thumb.webp` (≈400 px), immutable.
 * At most one photo per step. Read them only through `resolveStepImages()`.
 */
export interface StepImage {
  /** 0-based index into `Recipe.steps`. */
  step: number;
  /**
   * `stepKey()` of the step text when the photo was last saved. If an app version that does
   * not know step photos reorders the steps, the photo finds its step again by this key.
   */
  key?: string;
  image: string;
  imageThumb: string;
}

export interface Recipe extends SyncRecord {
  title: string;
  description?: string;
  sourceUrl?: string;
  sourceName?: string;
  language: Language;
  /** File name in the data repo (images/<recipeId>-<hash>.webp). */
  image?: string;
  imageThumb?: string;
  /** Tiny base64 data URL or average colour shown while the image loads. */
  imagePlaceholder?: string;
  /** Base servings. */
  servings: number;
  prepTimeMin?: number;
  totalTimeMin?: number;
  ingredients: RecipeIngredient[];
  /** Group headings in display order, e.g. "Für den Teig". */
  ingredientGroups?: string[];
  steps: string[];
  /** Photos of single steps (optional, older recipes have none). See `StepImage`. */
  stepImages?: StepImage[];
  /** Derived automatically from ingredients unless `dietManual` is true. */
  diet: Diet;
  dietManual?: boolean;
  /** Unknown ingredients could change `diet` → shown as "Ernährung prüfen", excluded from diet filters. */
  dietUnsure?: boolean;
  /** Cuisine id, e.g. "italian" – label comes from config. */
  cuisine?: string;
  temperature: Temperature;
  mealType?: string[];
  tags: string[];
  /** true while a freshly imported recipe waits in the import inbox. */
  inbox?: boolean;
  /** Review hints for the inbox, e.g. "unmatched-ingredients". */
  issues?: string[];
  /**
   * Gaps marked with "Fehlt nichts" on "Angaben ergänzen" (decision 258), e.g. ["cuisine"].
   * They no longer count for this recipe. Ids from `gapRegistry`; unknown ones are kept.
   */
  gapsDismissed?: string[];
  createdAt: string;
}
