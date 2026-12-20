/**
 * Pure form logic of the screenshot import after "Zeilen zuordnen" (ScreenshotImportPage), decision 206.
 * No React, no storage: `useScreenshotForm` holds the state and calls these functions.
 */
import { realignSteps, type ImportedRecipe } from '@recip/shared';
import { AI_ISSUE } from '../../../services/ai';
import { assembleRecipe, ingredientLines, type ScreenshotSaveInput } from '../../../services/import';
import type { ClassifiedLine, LineKind } from '../../../services/import-lib/classify-lines';
import { assignPhotos } from '../../../services/import-lib/photo-regions';
import type { ScreenshotPhoto } from '../../../services/screenshot-photos';

/** A photo found inside the screenshots, with an id and an object URL for the preview. */
export interface PreparedPhoto extends ScreenshotPhoto {
  id: string;
  url: string;
}

/** A found photo and the step it belongs to (index into `splitSteps(stepsText)`). */
export interface FoundPhoto extends PreparedPhoto {
  step?: number;
}

export interface ScreenshotForm {
  /** The recognised lines with their kind ("Zeilen zuordnen"); empty after the AI. */
  lines: ClassifiedLine[];
  title: string;
  /** True while the title in the field was typed by hand; a new recognition keeps only such a title (decision 240). */
  titleTyped: boolean;
  /** Title as assembled from the lines, while a title line looked misread (the hint goes once the title is edited). */
  unsureTitle: string | undefined;
  servings: number;
  recognizedServings: number | undefined;
  ingredientsText: string;
  /** Ingredient lines whose amount the OCR repair guessed; they keep "Menge geraten" while unchanged. */
  guessedLines: string[];
  stepsText: string;
  found: FoundPhoto[];
  /** True when the photos were matched to the steps automatically. */
  foundAuto: boolean;
  /** The steps `found[].step` points into; kept in line while the steps are edited. */
  foundSteps: string[];
  /** The AI transcription the texts come from ("Mit KI erkennen"). */
  aiRecipe: ImportedRecipe | undefined;
}

export function emptyScreenshotForm(): ScreenshotForm {
  return {
    lines: [],
    title: '',
    titleTyped: false,
    unsureTitle: undefined,
    servings: 2,
    recognizedServings: undefined,
    ingredientsText: '',
    guessedLines: [],
    stepsText: '',
    found: [],
    foundAuto: false,
    foundSteps: [],
    aiRecipe: undefined,
  };
}

/** One step per line, as the save reads the steps field. */
export const splitSteps = (text: string): string[] =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** Steps changed: photos stay with their steps (decision 140). */
export function updateSteps(form: ScreenshotForm, text: string): ScreenshotForm {
  const next = splitSteps(text);
  const map = realignSteps(form.foundSteps, next);
  return {
    ...form,
    stepsText: text,
    foundSteps: next,
    found: form.found.map((p) => ({ ...p, step: p.step === undefined ? undefined : map[p.step] })),
  };
}

/** New line assignment: title, ingredients and steps are built again from the lines. */
export function applyLines(form: ScreenshotForm, lines: ClassifiedLine[]): ScreenshotForm {
  const asm = assembleRecipe(lines);
  return updateSteps(
    {
      ...form,
      lines,
      // a title typed earlier stays when the lines have none
      title: asm.title || form.title,
      titleTyped: asm.title ? false : form.titleTyped,
      unsureTitle: asm.titleUncertain && asm.title ? asm.title : undefined,
      ingredientsText: asm.ingredients.join('\n'),
      guessedLines: asm.uncertainIngredients,
    },
    asm.steps.join('\n'),
  );
}

export function setLineKind(form: ScreenshotForm, index: number, kind: LineKind): ScreenshotForm {
  return applyLines(
    form,
    form.lines.map((l, i) => (i === index ? { ...l, kind } : l)),
  );
}

/** Takes over the photos found in the screenshots and matches them to `steps` when they clearly fit. */
export function takePhotos(form: ScreenshotForm, photos: PreparedPhoto[], steps: string[]): ScreenshotForm {
  const target = assignPhotos(photos, steps);
  return {
    ...form,
    foundSteps: steps,
    foundAuto: target.some((x) => x !== undefined),
    found: photos.map((p, i) => ({ ...p, ...(target[i] !== undefined ? { step: target[i] } : {}) })),
  };
}

/** One photo per step: a photo that had this step loses it. */
export function setPhotoStep(form: ScreenshotForm, id: string, step: number | undefined): ScreenshotForm {
  return {
    ...form,
    found: form.found.map((p) => (p.id === id ? { ...p, step } : step !== undefined && p.step === step ? { ...p, step: undefined } : p)),
  };
}

/** Sets the title typed by hand. */
export const typeTitle = (form: ScreenshotForm, title: string): ScreenshotForm => ({ ...form, title, titleTyped: true });

/** Title to start a new recognition with: only a typed title is kept, a recognised one is not (decision 240). */
const keptTitle = (form: ScreenshotForm): string => (form.titleTyped ? form.title : '');

/**
 * The result of the on-device text recognition. A title typed before stays when the lines have none;
 * the title of an earlier recognition does not (decision 240).
 */
export function fromRecognition(
  form: ScreenshotForm,
  result: { lines: ClassifiedLine[]; servings?: number },
  photos: PreparedPhoto[],
): ScreenshotForm {
  const next = applyLines(
    { ...form, title: keptTitle(form), recognizedServings: result.servings, servings: result.servings ?? 2, foundSteps: [], found: [] },
    result.lines,
  );
  return takePhotos(next, photos, assembleRecipe(result.lines).steps);
}

/** The result of "Mit KI erkennen": no line assignment, the texts come from the AI. */
export function fromAi(form: ScreenshotForm, recipe: ImportedRecipe, photos: PreparedPhoto[]): ScreenshotForm {
  const stepsText = recipe.steps.join('\n');
  return takePhotos(
    {
      ...form,
      aiRecipe: recipe,
      lines: [],
      // as with the recognition: a typed title stays only when the answer has none (decision 240)
      title: recipe.title.trim() || keptTitle(form),
      titleTyped: recipe.title.trim() ? false : !!form.titleTyped,
      unsureTitle: undefined,
      recognizedServings: recipe.servings,
      servings: recipe.servings ?? 2,
      ingredientsText: recipe.ingredients.map((i) => i.text).join('\n'),
      guessedLines: [],
      stepsText,
    },
    photos,
    splitSteps(stepsText),
  );
}

export type ScreenshotFormCheck =
  | { error: 'needTitle' | 'needContent' }
  | { error?: undefined; input: Omit<ScreenshotSaveInput, 'image' | 'replaceId'> };

/** Checks the form and builds what `saveScreenshotRecipe` stores (photos only for existing steps). */
export function screenshotSaveInput(form: ScreenshotForm): ScreenshotFormCheck {
  const ingredients = form.ingredientsText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const steps = splitSteps(form.stepsText);
  if (!form.title.trim()) return { error: 'needTitle' };
  if (ingredients.length === 0 && steps.length === 0) return { error: 'needContent' };
  return {
    input: {
      title: form.title,
      servings: form.servings,
      ingredients: ingredientLines(ingredients, form.guessedLines),
      steps,
      ...(form.aiRecipe ? { base: form.aiRecipe, extraIssues: [AI_ISSUE] } : {}),
      stepImages: form.found.flatMap((p) => (p.step !== undefined && p.step < steps.length ? [{ step: p.step, blob: p.blob }] : [])),
    },
  };
}
