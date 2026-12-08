/**
 * Converts imperial values inside free text (steps): "400°F" → "200 °C",
 * "9-inch pan" → "23-cm pan". Baseline implementation; signature frozen.
 */
export function convertImperialInText(text: string): string {
  let out = text.replace(/(\d{2,3})\s*°?\s*(?:degrees\s*)?F\b(?!\w)/g, (_, f: string) => {
    const c = Math.round((((Number(f) - 32) * 5) / 9) / 5) * 5;
    return `${c} °C`;
  });
  out = out.replace(/(\d+(?:\.\d+)?)(\s*|-)(?:inch(?:es)?|in\.|")(?=[\s,.)-]|$)/g, (_, n: string, sep: string) => {
    const cm = Math.round(Number(n) * 2.54);
    return `${cm}${sep === '-' ? '-' : ' '}cm`;
  });
  return out;
}
