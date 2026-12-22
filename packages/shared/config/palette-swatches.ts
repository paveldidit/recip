/** Colour fields offered when choosing a colour of a custom palette (decision 274). Labels are in the UI texts. */
export const swatchHues = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink'] as const;
export type SwatchHue = (typeof swatchHues)[number];
export type SwatchTone = 'dark' | 'medium' | 'light';

/** One row per tone, one column per hue (same order as `swatchHues`). */
export const paletteSwatches: readonly { tone: SwatchTone; colors: readonly string[] }[] = [
  { tone: 'dark', colors: ['#8F2F36', '#873D00', '#695200', '#3E6200', '#00635B', '#005D82', '#504799', '#853166'] },
  { tone: 'medium', colors: ['#D9525A', '#D16100', '#A48200', '#639900', '#009B8F', '#0091C9', '#7E72E7', '#CA549D'] },
  { tone: 'light', colors: ['#FEAAA9', '#F9B189', '#DDC276', '#AFD28C', '#70D9CC', '#81CFFC', '#BDBCFF', '#F3AAD3'] },
];
