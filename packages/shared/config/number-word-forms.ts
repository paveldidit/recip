/**
 * Exceptions for words after a number in a step (F70, decision 283). The forms themselves come from the ingredient
 * catalog and the units; no second list of plurals here.
 */

/**
 * Ingredients that keep their form after a number ("2 Zucchini", "2 Paprika", "2 Eigelb"), although the catalog knows
 * an ending for the search. Lower-case, also as the last part of a compound ("Spitzpaprika").
 */
export const sameAfterNumber: string[] = ['zucchini', 'paprika', 'kohlrabi', 'eigelb', 'eiweiß', 'sesam'];

/** English words in the catalog that look like the singular of a German word ("melon" + e); never a singular here. */
export const notGermanSingular: string[] = ['melon', 'mandarin', 'margarin', 'gelatin', 'emmental'];

/** Words before the noun that look like an inflected adjective but have no endings ("1 super Apfel"). */
export const wordsWithoutEnding: string[] = ['super', 'lecker', 'mager'];

/** Prepositions that always take the dative: "mit 1 Ei" → "mit 2 Eiern". */
export const dativePrepositions: string[] = ['mit', 'aus', 'von', 'vom', 'bei', 'beim', 'samt', 'außer'];

/**
 * The ones that also reach the later parts of a list ("mit Mehl und 1 Ei"). Not "von": in "Saft von 1 Zitrone und
 * 1 Ei" the egg stands on its own.
 */
export const listPrepositions: string[] = ['mit', 'samt'];

/** Prepositions whose case depends on the verb, or that also mean something else ("bis zu 2 Eier"). */
export const unclearPrepositions: string[] = [
  'in', 'im', 'ins', 'an', 'am', 'ans', 'auf', 'aufs', 'über', 'unter', 'neben', 'vor', 'hinter', 'zwischen', 'zu', 'zum', 'zur', 'nach', 'seit',
];

/** Prepositions with the accusative, where the plural has no extra ending ("für 2 Eier"). */
export const accusativePrepositions: string[] = ['für', 'ohne', 'durch', 'um', 'gegen', 'pro'];

/** Words between a preposition and a number that change nothing ("mit je 1 Ei", "mit den 2 Eiern"). */
export const wordsBeforeNumber: string[] = ['je', 'jeweils', 'ca', 'ca.', 'circa', 'etwa', 'ungefähr', 'nur', 'noch', 'insgesamt', 'mindestens', 'den', 'dem'];
