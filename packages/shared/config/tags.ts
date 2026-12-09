/**
 * Common tags in one language. Imported recipes bring tags in German and English
 * ("nut free", "Ohne Nüsse", "nussfrei"); all variants listed here are shown and saved
 * as the German label. Matching ignores case, umlauts, spaces and hyphens.
 * Tags not listed here stay as they are.
 */
export const tagAliases: { label: string; aliases: string[] }[] = [
  // Diet and allergies
  { label: 'Vegan', aliases: ['vegan', 'plant based', 'pflanzlich', 'rein pflanzlich'] },
  { label: 'Vegetarisch', aliases: ['vegetarian', 'veggie', 'vegetarisch', 'fleischlos', 'meatless'] },
  { label: 'Ohne Nüsse', aliases: ['nut free', 'nutfree', 'nuts free', 'ohne nuss', 'ohne nuesse', 'nussfrei'] },
  { label: 'Glutenfrei', aliases: ['gluten free', 'glutenfrei', 'ohne gluten', 'gf'] },
  { label: 'Laktosefrei', aliases: ['lactose free', 'laktosefrei', 'ohne laktose'] },
  { label: 'Milchfrei', aliases: ['dairy free', 'milchfrei', 'ohne milch', 'ohne milchprodukte', 'df'] },
  { label: 'Ohne Ei', aliases: ['egg free', 'eggless', 'eifrei', 'ohne ei', 'ohne eier'] },
  { label: 'Ohne Zucker', aliases: ['sugar free', 'no sugar', 'refined sugar free', 'zuckerfrei', 'ohne zucker'] },
  { label: 'Low Carb', aliases: ['low carb', 'lowcarb', 'kohlenhydratarm'] },
  { label: 'Keto', aliases: ['keto', 'ketogenic', 'ketogen'] },
  { label: 'Proteinreich', aliases: ['high protein', 'protein', 'proteinreich', 'eiweissreich', 'eiweiss'] },
  { label: 'Fettarm', aliases: ['low fat', 'fettarm'] },
  { label: 'Gesund', aliases: ['healthy', 'gesund'] },
  // Effort and cost
  { label: 'Schnell', aliases: ['quick', 'fast', 'quick meals', 'schnell', 'schnelle kueche', 'under 30 minutes', '30 minute meals'] },
  { label: 'Einfach', aliases: ['easy', 'simple', 'einfach', 'beginner'] },
  { label: 'Schnell & einfach', aliases: ['quick and easy', 'quick & easy', 'easy and quick', 'schnell und einfach', 'schnell & einfach'] },
  { label: 'One Pot', aliases: ['one pot', 'one pan', 'one pot meal', 'eintopfgericht'] },
  { label: 'Meal Prep', aliases: ['meal prep', 'vorkochen', 'zum vorbereiten', 'make ahead'] },
  { label: 'Günstig', aliases: ['budget', 'cheap', 'budget friendly', 'guenstig', 'preiswert'] },
  { label: 'Kinderfreundlich', aliases: ['kid friendly', 'kids', 'family friendly', 'familienfreundlich', 'kinderfreundlich', 'fuer kinder'] },
  { label: 'Resteverwertung', aliases: ['leftovers', 'resteverwertung', 'reste'] },
  // Meal and course
  { label: 'Frühstück', aliases: ['breakfast', 'fruehstueck', 'brunch'] },
  { label: 'Mittagessen', aliases: ['lunch', 'mittagessen'] },
  { label: 'Abendessen', aliases: ['dinner', 'supper', 'abendessen', 'abendbrot'] },
  { label: 'Hauptgericht', aliases: ['main', 'main course', 'main dish', 'mains', 'hauptgericht', 'hauptspeise'] },
  { label: 'Beilage', aliases: ['side', 'side dish', 'sides', 'beilage'] },
  { label: 'Vorspeise', aliases: ['starter', 'appetizer', 'appetiser', 'vorspeise'] },
  { label: 'Salat', aliases: ['salad', 'salads', 'salat'] },
  { label: 'Suppe', aliases: ['soup', 'soups', 'suppe'] },
  { label: 'Dessert', aliases: ['dessert', 'desserts', 'nachtisch', 'nachspeise'] },
  { label: 'Backen', aliases: ['baking', 'backen', 'gebaeck'] },
  { label: 'Snack', aliases: ['snack', 'snacks'] },
  { label: 'Fingerfood', aliases: ['finger food', 'fingerfood'] },
  { label: 'Getränk', aliases: ['drink', 'drinks', 'beverage', 'getraenk', 'getraenke'] },
  // Occasion and season
  { label: 'Grillen', aliases: ['bbq', 'barbecue', 'grill', 'grilling', 'grillen'] },
  { label: 'Party', aliases: ['party', 'party food'] },
  { label: 'Frühling', aliases: ['spring', 'fruehling'] },
  { label: 'Sommer', aliases: ['summer', 'sommer'] },
  { label: 'Herbst', aliases: ['autumn', 'fall', 'herbst'] },
  { label: 'Winter', aliases: ['winter'] },
  { label: 'Weihnachten', aliases: ['christmas', 'xmas', 'weihnachten'] },
  { label: 'Ostern', aliases: ['easter', 'ostern'] },
  // Taste
  { label: 'Scharf', aliases: ['spicy', 'scharf'] },
  { label: 'Comfort Food', aliases: ['comfort food', 'soul food', 'seelenfutter'] },
];
