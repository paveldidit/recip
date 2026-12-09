/**
 * Normalised units. id = stored value in RecipeIngredient.unit (German short form,
 * because it is also what is displayed). `aliases` (lower-case) are recognised by the parser.
 * `kind` + `factor` define compatibility: amounts of the same kind can be summed
 * (factor converts to the base unit g / ml / piece).
 */
export type UnitKind = 'mass' | 'volume' | 'count' | 'other';

export interface UnitConfig {
  id: string;
  kind: UnitKind;
  /** Factor to base unit of its kind (g for mass, ml for volume). */
  factor?: number;
  /** Label for singular/plural display. */
  label: { one: string; many: string };
  aliases: string[];
  /** Round scaled amounts to this step (e.g. 0.5 for pieces, 5 for grams > 50). */
  roundTo?: number;
  /** Metric unit? Imperial units are converted on import. */
  metric: boolean;
}

export const units: UnitConfig[] = [
  { id: 'g', kind: 'mass', factor: 1, label: { one: 'g', many: 'g' }, aliases: ['g', 'g.', 'gr', 'gr.', 'gramm', 'gram', 'grams', 'gramm.'], metric: true },
  { id: 'kg', kind: 'mass', factor: 1000, label: { one: 'kg', many: 'kg' }, aliases: ['kg', 'kilo', 'kilogramm', 'kilogram', 'kilograms'], metric: true },
  { id: 'mg', kind: 'mass', factor: 0.001, label: { one: 'mg', many: 'mg' }, aliases: ['mg', 'milligramm'], metric: true },
  { id: 'ml', kind: 'volume', factor: 1, label: { one: 'ml', many: 'ml' }, aliases: ['ml', 'milliliter', 'millilitre', 'milliliters'], metric: true },
  { id: 'cl', kind: 'volume', factor: 10, label: { one: 'cl', many: 'cl' }, aliases: ['cl', 'zentiliter'], metric: true },
  { id: 'dl', kind: 'volume', factor: 100, label: { one: 'dl', many: 'dl' }, aliases: ['dl', 'deziliter'], metric: true },
  { id: 'l', kind: 'volume', factor: 1000, label: { one: 'l', many: 'l' }, aliases: ['l', 'liter', 'litre', 'liters', 'litres', 'ltr', 'ltr.'], metric: true },
  { id: 'EL', kind: 'volume', factor: 15, label: { one: 'EL', many: 'EL' }, aliases: ['el', 'el.', 'essl.', 'essl', 'eßl.', 'eßl', 'esslöffel', 'eßlöffel', 'essloeffel', 'essl.löffel', 'tbsp', 'tbsp.', 'tbs', 'tablespoon', 'tablespoons', 'tbl'], roundTo: 0.5, metric: true },
  { id: 'TL', kind: 'volume', factor: 5, label: { one: 'TL', many: 'TL' }, aliases: ['tl', 'tl.', 'teel.', 'teel', 'teelöffel', 'teeloeffel', 'tsp', 'tsp.', 'teaspoon', 'teaspoons'], roundTo: 0.5, metric: true },
  { id: 'Stk', kind: 'count', factor: 1, label: { one: 'Stk.', many: 'Stk.' }, aliases: ['stk', 'stk.', 'stück', 'st.', 'piece', 'pieces', 'pc', 'pcs'], roundTo: 0.5, metric: true },
  { id: 'Prise', kind: 'other', label: { one: 'Prise', many: 'Prisen' }, aliases: ['prise', 'prisen', 'pr.', 'pinch', 'pinches'], roundTo: 1, metric: true },
  { id: 'Msp', kind: 'other', label: { one: 'Msp.', many: 'Msp.' }, aliases: ['msp', 'msp.', 'messerspitze', 'messerspitzen'], roundTo: 1, metric: true },
  { id: 'Bund', kind: 'other', label: { one: 'Bund', many: 'Bund' }, aliases: ['bund', 'bündel', 'bunch', 'bunches', 'bd.', 'bd'], roundTo: 0.5, metric: true },
  { id: 'Dose', kind: 'other', label: { one: 'Dose', many: 'Dosen' }, aliases: ['dose', 'dosen', 'döschen', 'can', 'cans', 'tin', 'tins', 'ds.'], roundTo: 0.5, metric: true },
  { id: 'Glas', kind: 'other', label: { one: 'Glas', many: 'Gläser' }, aliases: ['glas', 'gläser', 'jar', 'jars'], roundTo: 0.5, metric: true },
  { id: 'Flasche', kind: 'other', label: { one: 'Flasche', many: 'Flaschen' }, aliases: ['flasche', 'flaschen', 'bottle', 'bottles'], roundTo: 0.5, metric: true },
  { id: 'Pck', kind: 'other', label: { one: 'Pck.', many: 'Pck.' }, aliases: ['pck', 'pck.', 'pk.', 'pkg.', 'päckchen', 'packung', 'packungen', 'pkg', 'pkt', 'pkt.', 'package', 'packages', 'packet', 'packets', 'pack', 'tüte', 'tüten', 'beutel', 'bag', 'bags'], roundTo: 0.5, metric: true },
  { id: 'Becher', kind: 'other', label: { one: 'Becher', many: 'Becher' }, aliases: ['becher', 'tub'], roundTo: 0.5, metric: true },
  { id: 'Zehe', kind: 'count', factor: 1, label: { one: 'Zehe', many: 'Zehen' }, aliases: ['zehe', 'zehen', 'clove', 'cloves'], roundTo: 0.5, metric: true },
  { id: 'Scheibe', kind: 'count', factor: 1, label: { one: 'Scheibe', many: 'Scheiben' }, aliases: ['scheibe', 'scheiben', 'slice', 'slices'], roundTo: 0.5, metric: true },
  { id: 'Handvoll', kind: 'other', label: { one: 'Handvoll', many: 'Handvoll' }, aliases: ['handvoll', 'hand voll', 'handful', 'handfuls'], roundTo: 0.5, metric: true },
  { id: 'Zweig', kind: 'count', factor: 1, label: { one: 'Zweig', many: 'Zweige' }, aliases: ['zweig', 'zweige', 'stiel', 'stiele', 'stängel', 'stengel', 'sprig', 'sprigs'], roundTo: 0.5, metric: true },
  { id: 'Blatt', kind: 'count', factor: 1, label: { one: 'Blatt', many: 'Blätter' }, aliases: ['blatt', 'blätter', 'leaf', 'leaves'], roundTo: 0.5, metric: true },
  { id: 'Tasse', kind: 'volume', factor: 150, label: { one: 'Tasse', many: 'Tassen' }, aliases: ['tasse', 'tassen'], roundTo: 0.25, metric: true },
  { id: 'Schuss', kind: 'other', label: { one: 'Schuss', many: 'Schuss' }, aliases: ['schuss', 'splash', 'dash'], roundTo: 1, metric: true },
  { id: 'Spritzer', kind: 'other', label: { one: 'Spritzer', many: 'Spritzer' }, aliases: ['spritzer'], roundTo: 1, metric: true },
  { id: 'Würfel', kind: 'count', factor: 1, label: { one: 'Würfel', many: 'Würfel' }, aliases: ['würfel', 'cube', 'cubes'], roundTo: 0.5, metric: true },
  { id: 'Kopf', kind: 'count', factor: 1, label: { one: 'Kopf', many: 'Köpfe' }, aliases: ['kopf', 'köpfe', 'head', 'heads'], roundTo: 0.5, metric: true },
  { id: 'Stange', kind: 'count', factor: 1, label: { one: 'Stange', many: 'Stangen' }, aliases: ['stange', 'stangen', 'stalk', 'stalks', 'stick', 'sticks'], roundTo: 0.5, metric: true },
  { id: 'Knolle', kind: 'count', factor: 1, label: { one: 'Knolle', many: 'Knollen' }, aliases: ['knolle', 'knollen', 'bulb', 'bulbs'], roundTo: 0.5, metric: true },
  // Imperial units – converted to metric on import, never stored.
  { id: 'cup', kind: 'volume', factor: 240, label: { one: 'cup', many: 'cups' }, aliases: ['cup', 'cups', 'c.', 'c'], metric: false },
  { id: 'floz', kind: 'volume', factor: 29.5735, label: { one: 'fl oz', many: 'fl oz' }, aliases: ['fl oz', 'fl. oz.', 'fl. oz', 'fl.oz', 'floz', 'fluid ounce', 'fluid ounces'], metric: false },
  { id: 'pint', kind: 'volume', factor: 473.176, label: { one: 'pint', many: 'pints' }, aliases: ['pint', 'pints', 'pt'], metric: false },
  { id: 'quart', kind: 'volume', factor: 946.353, label: { one: 'quart', many: 'quarts' }, aliases: ['quart', 'quarts', 'qt'], metric: false },
  { id: 'oz', kind: 'mass', factor: 28.3495, label: { one: 'oz', many: 'oz' }, aliases: ['oz', 'oz.', 'ounce', 'ounces'], metric: false },
  // German pound = 500 g ("1/2 Pfund Zucker"), converted to g like other non-metric units
  { id: 'Pfund', kind: 'mass', factor: 500, label: { one: 'Pfund', many: 'Pfund' }, aliases: ['pfund', 'pfd', 'pfd.'], metric: false },
  { id: 'lb', kind: 'mass', factor: 453.592, label: { one: 'lb', many: 'lb' }, aliases: ['lb', 'lb.', 'lbs', 'lbs.', 'pound', 'pounds'], metric: false },
];
