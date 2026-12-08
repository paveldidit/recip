/**
 * Default cuisine list. id = English technical id, label = German display text.
 * `hue` drives the gradient placeholder for recipes without an image;
 * `icon` is a lucide icon name. Users can add/hide cuisines in settings
 * (synced as settingsShared records of type "cuisine").
 */
export interface CuisineConfig {
  id: string;
  label: string;
  /** Index into brand.placeholders (0..2) */
  placeholder: number;
  icon: string;
  /** Keywords (de/en, lower-case) used by the rule based classifier. */
  keywords: string[];
}

export const cuisines: CuisineConfig[] = [
  { id: 'german', label: 'Deutsch', placeholder: 2, icon: 'Wheat', keywords: ['deutsch', 'german', 'spätzle', 'knödel', 'schnitzel', 'rouladen', 'sauerkraut', 'maultaschen', 'kartoffelsalat', 'flammkuchen'] },
  { id: 'italian', label: 'Italienisch', placeholder: 0, icon: 'Pizza', keywords: ['italien', 'italian', 'pasta', 'risotto', 'pizza', 'lasagne', 'lasagna', 'gnocchi', 'pesto', 'bruschetta', 'parmigiana', 'carbonara', 'bolognese', 'tiramisu', 'focaccia', 'minestrone'] },
  { id: 'mediterranean', label: 'Mediterran', placeholder: 0, icon: 'Sun', keywords: ['mediterran', 'mediterranean', 'griechisch', 'greek', 'tzatziki', 'moussaka', 'souvlaki', 'feta'] },
  { id: 'french', label: 'Französisch', placeholder: 1, icon: 'Croissant', keywords: ['französisch', 'french', 'quiche', 'ratatouille', 'crêpe', 'crepe', 'gratin', 'bouillabaisse'] },
  { id: 'spanish', label: 'Spanisch', placeholder: 2, icon: 'Flame', keywords: ['spanisch', 'spanish', 'paella', 'tapas', 'gazpacho', 'tortilla española', 'chorizo'] },
  { id: 'oriental', label: 'Orientalisch', placeholder: 2, icon: 'Moon', keywords: ['orientalisch', 'middle eastern', 'arabisch', 'türkisch', 'turkish', 'libanesisch', 'lebanese', 'falafel', 'hummus', 'shakshuka', 'tahini', 'za\'atar', 'sumach', 'börek', 'couscous', 'tabouleh', 'baba ganoush'] },
  { id: 'indian', label: 'Indisch', placeholder: 1, icon: 'Soup', keywords: ['indisch', 'indian', 'curry', 'dal', 'dhal', 'masala', 'tikka', 'naan', 'paneer', 'korma', 'biryani', 'chana', 'garam masala', 'samosa'] },
  { id: 'asian', label: 'Asiatisch', placeholder: 0, icon: 'Salad', keywords: ['asiatisch', 'asian', 'wok', 'sojasauce', 'soy sauce', 'tofu', 'ingwer', 'sesam', 'reisnudeln', 'teriyaki'] },
  { id: 'thai', label: 'Thailändisch', placeholder: 0, icon: 'Leaf', keywords: ['thai', 'thailändisch', 'pad thai', 'kokosmilch', 'coconut milk', 'zitronengras', 'lemongrass', 'currypaste', 'curry paste', 'fischsauce'] },
  { id: 'japanese', label: 'Japanisch', placeholder: 1, icon: 'Fish', keywords: ['japanisch', 'japanese', 'sushi', 'ramen', 'miso', 'udon', 'teriyaki', 'tempura', 'onigiri', 'mirin'] },
  { id: 'chinese', label: 'Chinesisch', placeholder: 2, icon: 'Utensils', keywords: ['chinesisch', 'chinese', 'dim sum', 'kung pao', 'hoisin', 'bok choy', 'pak choi', 'mapo'] },
  { id: 'korean', label: 'Koreanisch', placeholder: 1, icon: 'Flame', keywords: ['koreanisch', 'korean', 'kimchi', 'gochujang', 'bibimbap', 'bulgogi'] },
  { id: 'vietnamese', label: 'Vietnamesisch', placeholder: 0, icon: 'Soup', keywords: ['vietnamesisch', 'vietnamese', 'pho', 'banh mi', 'sommerrollen', 'summer rolls'] },
  { id: 'mexican', label: 'Mexikanisch', placeholder: 2, icon: 'Flame', keywords: ['mexikanisch', 'mexican', 'taco', 'tacos', 'burrito', 'enchilada', 'quesadilla', 'guacamole', 'nachos', 'chili sin carne', 'chili con carne', 'tortilla', 'jalapeño', 'fajita'] },
  { id: 'american', label: 'Amerikanisch', placeholder: 1, icon: 'Sandwich', keywords: ['amerikanisch', 'american', 'burger', 'bbq', 'pancakes', 'mac and cheese', 'brownies', 'cheesecake'] },
  { id: 'african', label: 'Afrikanisch', placeholder: 2, icon: 'Sun', keywords: ['afrikanisch', 'african', 'äthiopisch', 'ethiopian', 'marokkanisch', 'moroccan', 'tajine', 'harissa', 'berbere'] },
  { id: 'other', label: 'Sonstige', placeholder: 1, icon: 'ChefHat', keywords: [] },
];
