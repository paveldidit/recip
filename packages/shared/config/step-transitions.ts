/**
 * Lines that recipe apps put between the ingredients and the first real step, e.g. KptnCook's
 * "Alles parat?" (often with a photo of all ingredients) or "Los geht's!" (decision 213).
 * They are no step: the KptnCook import drops a step whose whole text is one of these, the
 * screenshot import ignores such a line (`isStepTransition` in domain/text/transitions.ts).
 *
 * Written as compared: lower case, without punctuation and apostrophes ("Los geht’s!" → "los gehts").
 */
export const stepTransitionPhrases: readonly string[] = ['alles parat', 'los gehts'];
