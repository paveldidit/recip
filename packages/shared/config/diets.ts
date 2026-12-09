import type { Diet } from '../src/models/base';

/** Diet levels; `rank` – the highest rank among all ingredients wins. */
export const diets: { id: Diet; label: string; short: string; rank: number }[] = [
  { id: 'vegan', label: 'Vegan', short: 'vegan', rank: 0 },
  { id: 'vegetarian', label: 'Vegetarisch', short: 'veggie', rank: 1 },
  { id: 'pescatarian', label: 'Pescetarisch', short: 'Fisch', rank: 2 },
  { id: 'meat', label: 'Mit Fleisch', short: 'Fleisch', rank: 3 },
];

export const mealTypes: { id: string; label: string }[] = [
  { id: 'breakfast', label: 'Frühstück' },
  { id: 'main', label: 'Hauptgericht' },
  { id: 'side', label: 'Beilage' },
  { id: 'salad', label: 'Salat' },
  { id: 'soup', label: 'Suppe' },
  { id: 'dessert', label: 'Dessert' },
  { id: 'baking', label: 'Backen' },
  { id: 'snack', label: 'Snack' },
  { id: 'drink', label: 'Getränk' },
];
