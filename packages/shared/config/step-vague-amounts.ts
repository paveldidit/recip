/**
 * Words right before an ingredient that say "a bit of it" (F67, decision 280): "etwas Olivenöl" shows only the name
 * under "Dafür brauchst du", not the whole amount of the list. An amount in the same step wins.
 */
export const stepVagueAmounts: string[] = ['etwas', 'ein wenig', 'ein bisschen', 'some', 'a little'];

/** After "etwas" these make it an adverb ("etwas später die Butter zugeben"): no amount of an ingredient. */
export const stepVagueAdverbs: string[] = ['später', 'früher', 'länger', 'later', 'longer'];
