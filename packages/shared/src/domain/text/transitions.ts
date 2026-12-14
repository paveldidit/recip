import { stepTransitionPhrases } from '../../../config/step-transitions';

/** "Los geht’s!" → "los gehts": lower case, apostrophes removed, other punctuation as space. */
export function transitionKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Is the WHOLE line a transition like "Alles parat?" or "Los geht's!" (case and punctuation do not
 * matter, decision 213)? "Alles parat? Dann den Ofen vorheizen." is a real step and gives false.
 */
export function isStepTransition(text: string): boolean {
  const key = transitionKey(text);
  return key !== '' && stepTransitionPhrases.includes(key);
}
