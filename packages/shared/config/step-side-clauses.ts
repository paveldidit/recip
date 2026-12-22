/**
 * Clauses about something that runs on its own meanwhile (F66, decision 280): "Während die Kartoffeln backen, den
 * Salat waschen" does not need potatoes. "Dafür brauchst du" skips such a clause; the text shown stays as it is.
 *
 * Only `starts` followed by a clause that ends with one of `verbs` counts, up to its comma or the end of the
 * sentence. Verbs for something you do yourself ("während die Sahne langsam einläuft") are left out on purpose:
 * then the ingredient stays. "Wenn", "sobald" and "nachdem" are no such words.
 */
export const sideClauseStarts: { de: string[]; en: string[] } = { de: ['während', 'solange'], en: ['while'] };

export const sideClauseVerbs: { de: string[]; en: string[] } = {
  de: [
    'backen', 'backt', 'bäckt', 'kochen', 'kocht', 'köcheln', 'köchelt', 'simmern', 'simmert', 'garen', 'gart', 'schmoren', 'schmort',
    'ziehen', 'zieht', 'durchziehen', 'durchzieht', 'ruhen', 'ruht', 'quellen', 'quillt', 'gehen', 'geht', 'aufgehen', 'aufgeht',
    'abkühlen', 'abkühlt', 'auskühlen', 'auskühlt',
  ],
  en: [
    'bake', 'bakes', 'cook', 'cooks', 'boil', 'boils', 'simmer', 'simmers', 'roast', 'roasts', 'rest', 'rests', 'rise', 'rises', 'cool', 'cools',
    'chill', 'chills', 'soak', 'soaks',
  ],
};

/** "… im Ofen sind", "… im Kühlschrank ist", "are in the oven", "is baking": also something that runs on its own. */
export const sideClausePhrases: { de: string; en: string } = {
  de: String.raw`im\s+(?:\p{L}+\s+)?(?:ofen|backofen|kühlschrank)\s+(?:ist|sind|steht|stehen|bleibt|bleiben)`,
  en: String.raw`(?:is|are)\s+(?:in\s+the\s+(?:hot\s+)?(?:oven|fridge|refrigerator)|baking|cooking|boiling|simmering|roasting|resting|rising|cooling|chilling|soaking)`,
};

/** Subjects that act themselves ("während du die Kartoffeln kochst"): the clause stays. */
export const sideClauseActors: string[] = ['du', 'ihr', 'sie', 'er', 'es', 'man', 'wir', 'ich', 'you', 'we', 'i', 'they', 'it'];

/** "Während des Kochens", "während der Backzeit", "während der 20 Minuten": a time, not a clause. */
export const sideClauseTimes =
  /^(?:(?:des|dieses|eines|dem|diesem)\s|(?:der|dieser|den|the)\s+(?:(?:gesamten|ganzen|letzten|ersten|restlichen|last|first)\s+)?(?:\d|\p{L}*(?:zeit|dauer|phase|pause|ruhe|time)(?!\p{L})))/iu;
