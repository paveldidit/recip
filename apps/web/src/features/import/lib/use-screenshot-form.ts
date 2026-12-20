import { useEffect, useMemo, useRef, useState } from 'react';
import type { ImportedRecipe } from '@recip/shared';
import type { ClassifiedLine, LineKind } from '../../../services/import-lib/classify-lines';
import type { ScreenshotPhoto } from '../../../services/screenshot-photos';
import {
  emptyScreenshotForm,
  fromAi,
  fromRecognition,
  setLineKind,
  setPhotoStep,
  typeTitle,
  updateSteps,
  type PreparedPhoto,
  type ScreenshotForm,
} from './screenshot-form';

/**
 * State of the screenshot import form (see `screenshot-form.ts`). Gives the found photos an id and a
 * preview URL; the URLs are revoked when the page closes.
 */
export function useScreenshotForm() {
  const [form, setForm] = useState<ScreenshotForm>(emptyScreenshotForm);
  const urls = useRef<string[]>([]);
  const seq = useRef(0);

  useEffect(
    () => () => {
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  const actions = useMemo(() => {
    // outside the state updaters: those may run twice, the URLs must be made once
    const prepare = (photos: ScreenshotPhoto[]): PreparedPhoto[] =>
      photos.map((p) => {
        const url = URL.createObjectURL(p.blob);
        urls.current.push(url);
        return { ...p, id: `p${++seq.current}`, url };
      });
    return {
      recognized(result: { lines: ClassifiedLine[]; servings?: number }, photos: ScreenshotPhoto[]) {
        const prepared = prepare(photos);
        setForm((f) => fromRecognition(f, result, prepared));
      },
      fromAi(recipe: ImportedRecipe, photos: ScreenshotPhoto[]) {
        const prepared = prepare(photos);
        setForm((f) => fromAi(f, recipe, prepared));
      },
      clearAi: () => setForm((f) => ({ ...f, aiRecipe: undefined })),
      setTitle: (title: string) => setForm((f) => typeTitle(f, title)),
      setServings: (servings: number) => setForm((f) => ({ ...f, servings })),
      setIngredientsText: (ingredientsText: string) => setForm((f) => ({ ...f, ingredientsText })),
      setStepsText: (text: string) => setForm((f) => updateSteps(f, text)),
      setLineKind: (index: number, kind: LineKind) => setForm((f) => setLineKind(f, index, kind)),
      setPhotoStep: (id: string, step: number | undefined) => setForm((f) => setPhotoStep(f, id, step)),
    };
  }, []);

  return { form, ...actions };
}
