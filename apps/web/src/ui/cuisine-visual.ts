import { cuisines } from '@recip/shared';

/** Placeholder colour index + icon for a cuisine (falls back to a stable choice by recipe id). */
export function cuisineVisual(cuisineId: string | undefined, seed: string): { placeholder: number; icon: string } {
  const c = cuisines.find((x) => x.id === cuisineId);
  if (c) return { placeholder: c.placeholder, icon: c.icon };
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return { placeholder: Math.abs(h) % 3, icon: 'ChefHat' };
}
