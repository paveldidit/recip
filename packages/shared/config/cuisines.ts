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
  /** Strong keywords (de/en, lower-case) used by the rule based classifier (word-start match). */
  keywords: string[];
  /** Generic ingredient-like keywords that only hint at a cuisine (counted with a lower weight). */
  weakKeywords?: string[];
}

export const cuisines: CuisineConfig[] = [
  {
    id: 'german', label: 'Deutsch', placeholder: 2, icon: 'Wheat',
    keywords: ['deutsch', 'german', 'spätzle', 'knödel', 'schnitzel', 'rouladen', 'sauerkraut', 'maultaschen', 'kartoffelsalat', 'flammkuchen', 'bratwurst', 'currywurst', 'eintopf', 'kartoffelpuffer', 'reibekuchen', 'sauerbraten', 'rotkohl', 'grünkohl', 'königsberger klopse', 'labskaus', 'bratkartoffeln', 'zwiebelkuchen', 'apfelstrudel', 'semmelknödel', 'kartoffelklöße', 'kässpätzle', 'käsespätzle', 'linsensuppe', 'erbsensuppe', 'gulasch', 'frikadellen', 'buletten', 'pellkartoffeln', 'schweinebraten', 'leberkäse', 'brezel', 'streuselkuchen', 'schwarzwälder', 'bayerisch', 'schwäbisch', 'hausmannskost', 'kohlrouladen', 'rinderrouladen', 'quarkkeulchen', 'germknödel', 'kaiserschmarrn'],
  },
  {
    id: 'italian', label: 'Italienisch', placeholder: 0, icon: 'Pizza',
    keywords: ['italien', 'italian', 'pasta', 'risotto', 'pizza', 'lasagne', 'lasagna', 'gnocchi', 'pesto', 'bruschetta', 'parmigiana', 'carbonara', 'bolognese', 'tiramisu', 'focaccia', 'minestrone', 'spaghetti', 'penne', 'tagliatelle', 'ravioli', 'tortellini', 'cannelloni', 'ragù', 'ragu', 'arrabbiata', 'aglio e olio', 'cacio e pepe', 'amatriciana', 'ossobuco', 'saltimbocca', 'panna cotta', 'caprese', 'prosciutto', 'antipasti', 'panzanella', 'arancini', 'polenta', 'piadina', 'orecchiette', 'linguine', 'fettuccine', 'rigatoni', 'ciabatta', 'calzone', 'affogato', 'cantucci', 'pomodori', 'puttanesca', 'vitello tonnato', 'stracciatella', 'zabaione', 'mozzarella', 'ricotta', 'pecorino', 'gorgonzola'],
    weakKeywords: ['parmesan', 'basilikum', 'basil', 'balsamico', 'olivenöl'],
  },
  {
    id: 'mediterranean', label: 'Mediterran', placeholder: 0, icon: 'Sun',
    keywords: ['mediterran', 'mediterranean', 'griechisch', 'greek', 'tzatziki', 'moussaka', 'souvlaki', 'gyros', 'halloumi', 'spanakopita', 'dolmades', 'orzo', 'kalamata', 'griechischer salat', 'greek salad', 'bifteki', 'pita gyros'],
    weakKeywords: ['feta', 'oliven', 'olives', 'zucchini', 'auberginen'],
  },
  {
    id: 'french', label: 'Französisch', placeholder: 1, icon: 'Croissant',
    keywords: ['französisch', 'french', 'quiche', 'ratatouille', 'crêpe', 'crepe', 'gratin', 'bouillabaisse', 'coq au vin', 'croque', 'crème brûlée', 'creme brulee', 'tarte tatin', 'bourguignon', 'baguette', 'soufflé', 'souffle', 'béchamel', 'vichyssoise', 'cassoulet', 'pot-au-feu', 'galette', 'madeleines', 'macarons', 'éclair', 'croissant', 'confit', 'niçoise', 'nicoise', 'provençal', 'mousse au chocolat', 'quiche lorraine', 'clafoutis', 'tarte flambée'],
    weakKeywords: ['dijon', 'crème fraîche', 'creme fraiche', 'thymian'],
  },
  {
    id: 'spanish', label: 'Spanisch', placeholder: 2, icon: 'Flame',
    keywords: ['spanisch', 'spanish', 'paella', 'tapas', 'gazpacho', 'tortilla española', 'tortilla de patatas', 'chorizo', 'patatas bravas', 'gambas al ajillo', 'pimientos de padrón', 'sangría', 'sangria', 'manchego', 'pisto', 'salmorejo', 'croquetas', 'albóndigas', 'albondigas', 'serrano', 'jamón', 'romesco', 'churros', 'fideuà', 'fideua'],
    weakKeywords: ['pimentón', 'paprika geräuchert', 'smoked paprika'],
  },
  {
    id: 'oriental', label: 'Orientalisch', placeholder: 2, icon: 'Moon',
    keywords: ['orientalisch', 'middle eastern', 'arabisch', 'türkisch', 'turkish', 'libanesisch', 'lebanese', 'falafel', 'hummus', 'shakshuka', 'tahini', 'tahin', 'za\'atar', 'sumach', 'sumac', 'börek', 'couscous', 'tabouleh', 'taboulé', 'baba ganoush', 'shawarma', 'döner', 'kebab', 'köfte', 'kofta', 'fattoush', 'labneh', 'mujaddara', 'kibbeh', 'baklava', 'pide', 'lahmacun', 'ful medames', 'dolma', 'muhammara', 'mezze', 'baharat', 'ayran', 'menemen', 'imam bayildi', 'kisir', 'bulgur', 'persisch', 'persian', 'israelisch', 'israeli', 'ottolenghi', 'pita', 'fladenbrot'],
    weakKeywords: ['kichererbsen', 'chickpeas', 'granatapfel', 'pomegranate', 'kreuzkümmel', 'cumin', 'aubergine', 'minze'],
  },
  {
    id: 'indian', label: 'Indisch', placeholder: 1, icon: 'Soup',
    keywords: ['indisch', 'indian', 'dal', 'dhal', 'masala', 'tikka', 'naan', 'paneer', 'korma', 'biryani', 'chana', 'garam masala', 'samosa', 'tandoori', 'chutney', 'raita', 'aloo', 'gobi', 'saag', 'palak', 'rogan josh', 'vindaloo', 'madras', 'pakora', 'chapati', 'roti', 'paratha', 'dosa', 'idli', 'sambar', 'lassi', 'kadai', 'makhani', 'butter chicken', 'tadka', 'tarka', 'ghee', 'kheer', 'kichari', 'bhaji', 'jalfrezi', 'pilau', 'pulao', 'curryblätter', 'curry leaves'],
    weakKeywords: ['curry', 'kurkuma', 'turmeric', 'kreuzkümmel', 'cumin', 'koriander', 'linsen', 'kokosmilch'],
  },
  {
    id: 'asian', label: 'Asiatisch', placeholder: 0, icon: 'Salad',
    keywords: ['asiatisch', 'asian', 'wok', 'reisnudeln', 'rice noodles', 'stir fry', 'stir-fry', 'gebratene nudeln', 'fried rice', 'gebratener reis', 'glasnudeln', 'sesamöl', 'sesame oil', 'erdnusssauce', 'peanut sauce', 'satay', 'satay-sauce'],
    weakKeywords: ['sojasauce', 'soy sauce', 'sojasoße', 'tofu', 'ingwer', 'ginger', 'sesam', 'sesame', 'pak choi', 'bok choy', 'reisessig', 'frühlingszwiebel', 'sriracha', 'sambal', 'limette', 'koriander', 'cilantro'],
  },
  {
    id: 'thai', label: 'Thailändisch', placeholder: 0, icon: 'Leaf',
    keywords: ['thai', 'thailändisch', 'pad thai', 'zitronengras', 'lemongrass', 'currypaste', 'curry paste', 'grünes curry', 'green curry', 'rotes curry', 'red curry', 'gelbes curry', 'yellow curry', 'massaman', 'panang', 'tom kha', 'tom yum', 'larb', 'som tam', 'thai basil', 'thai-basilikum', 'kaffir', 'galangal', 'galgant', 'sticky rice', 'klebreis', 'mango sticky rice', 'pad kra pao', 'pad see ew'],
    weakKeywords: ['kokosmilch', 'coconut milk', 'fischsauce', 'fish sauce', 'limettensaft', 'erdnüsse', 'chili'],
  },
  {
    id: 'japanese', label: 'Japanisch', placeholder: 1, icon: 'Fish',
    keywords: ['japanisch', 'japanese', 'sushi', 'ramen', 'miso', 'udon', 'teriyaki', 'tempura', 'onigiri', 'mirin', 'dashi', 'nori', 'katsu', 'tonkatsu', 'gyoza', 'okonomiyaki', 'yakitori', 'edamame', 'matcha', 'soba', 'donburi', 'furikake', 'chirashi', 'sashimi', 'takoyaki', 'panko', 'wasabi', 'yakisoba', 'karaage', 'katsudon', 'oyakodon'],
  },
  {
    id: 'chinese', label: 'Chinesisch', placeholder: 2, icon: 'Utensils',
    keywords: ['chinesisch', 'chinese', 'dim sum', 'kung pao', 'hoisin', 'bok choy', 'pak choi', 'mapo', 'chop suey', 'szechuan', 'sichuan', 'schezuan', 'wonton', 'wan tan', 'chow mein', 'char siu', 'pekingente', 'peking duck', 'chinakohl', 'frühlingsrollen', 'spring rolls', 'dumplings', 'baozi', 'sweet and sour', 'süß-sauer', 'süßsauer', 'fünf-gewürze', 'five spice', 'shaoxing', 'xiaolongbao', 'lo mein', 'dan dan', 'congee', 'reisbrei', 'mie nudeln', 'gong bao'],
    weakKeywords: ['sojasauce', 'soy sauce', 'austernsauce', 'oyster sauce', 'ingwer', 'sesamöl', 'sternanis'],
  },
  {
    id: 'korean', label: 'Koreanisch', placeholder: 1, icon: 'Flame',
    keywords: ['koreanisch', 'korean', 'kimchi', 'gochujang', 'bibimbap', 'bulgogi', 'tteokbokki', 'japchae', 'gochugaru', 'banchan', 'galbi', 'korean fried chicken', 'sundubu', 'kimbap', 'jjigae', 'doenjang', 'pajeon', 'gimbap'],
    weakKeywords: ['sesamöl', 'sojasauce'],
  },
  {
    id: 'vietnamese', label: 'Vietnamesisch', placeholder: 0, icon: 'Soup',
    keywords: ['vietnamesisch', 'vietnamese', 'pho', 'banh mi', 'bánh mì', 'sommerrollen', 'summer rolls', 'bun cha', 'bún', 'nuoc cham', 'reispapier', 'rice paper', 'goi cuon', 'cao lau', 'com tam', 'banh xeo', 'nem'],
    weakKeywords: ['fischsauce', 'fish sauce', 'reisnudeln', 'minze', 'koriander', 'limette'],
  },
  {
    id: 'mexican', label: 'Mexikanisch', placeholder: 2, icon: 'Flame',
    keywords: ['mexikanisch', 'mexican', 'taco', 'tacos', 'burrito', 'enchilada', 'quesadilla', 'guacamole', 'nachos', 'chili sin carne', 'chili con carne', 'tortilla', 'jalapeño', 'jalapeno', 'fajita', 'salsa', 'pico de gallo', 'chipotle', 'tamales', 'mole', 'elote', 'refried beans', 'tostada', 'carnitas', 'al pastor', 'huevos rancheros', 'enchiladas', 'tex-mex', 'tex mex', 'taquitos', 'chilaquiles', 'pozole', 'churros', 'burrito bowl', 'taco bowl'],
    weakKeywords: ['schwarze bohnen', 'black beans', 'kidneybohnen', 'mais', 'limette', 'koriander', 'cilantro', 'avocado', 'kreuzkümmel'],
  },
  {
    id: 'american', label: 'Amerikanisch', placeholder: 1, icon: 'Sandwich',
    keywords: ['amerikanisch', 'american', 'burger', 'bbq', 'pancakes', 'mac and cheese', 'mac & cheese', 'brownies', 'brownie', 'cheesecake', 'coleslaw', 'cornbread', 'buffalo', 'meatloaf', 'sloppy joe', 'pulled pork', 'hot dog', 'pot roast', 'pumpkin pie', 'chocolate chip', 'cookies', 'muffins', 'donut', 'doughnut', 'apple pie', 'ranch', 'grits', 'jambalaya', 'gumbo', 'chowder', 'cobb salad', 'caesar salad', 'cäsar', 'sandwich', 'philly', 'waffles', 'biscuits', 'smores', 's\'mores', 'casserole', 'southern', 'tex'],
  },
  {
    id: 'african', label: 'Afrikanisch', placeholder: 2, icon: 'Sun',
    keywords: ['afrikanisch', 'african', 'äthiopisch', 'ethiopian', 'marokkanisch', 'moroccan', 'tajine', 'tagine', 'harissa', 'berbere', 'injera', 'bobotie', 'jollof', 'ras el hanout', 'peri peri', 'piri piri', 'harira', 'chermoula', 'fufu', 'egusi', 'suya', 'bunny chow', 'maafe', 'mafe', 'pastilla', 'merguez', 'ugali', 'doro wat', 'shakshuka', 'tunesisch', 'tunisian', 'ägyptisch', 'egyptian', 'koshari', 'kushari', 'südafrikanisch'],
  },
  { id: 'other', label: 'Sonstige', placeholder: 1, icon: 'ChefHat', keywords: [] },
];
