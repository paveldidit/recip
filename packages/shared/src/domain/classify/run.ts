import type {
  ClassificationSuggestion,
  Classifier,
  ClassifierContext,
  ClassifierInput,
} from '../../contracts/classifier';

/** Runs classifiers in order; the first defined value per field wins. */
export function runClassifiers(
  classifiers: readonly Classifier[],
  input: ClassifierInput,
  ctx: ClassifierContext,
): ClassificationSuggestion {
  const out: ClassificationSuggestion = {};
  const sorted = [...classifiers].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  for (const c of sorted) {
    const s = c.classify(input, ctx);
    for (const [k, v] of Object.entries(s) as [keyof ClassificationSuggestion, never][]) {
      if (v !== undefined && out[k] === undefined) out[k] = v;
    }
  }
  return out;
}
