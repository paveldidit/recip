import type { NavTone } from '../../app/feature';

/**
 * Tailwind classes of the round symbols on "Mehr". They must match `navToneTokens` in
 * packages/shared/config/brand.ts (checked in tones.test.ts); the contrast is tested there.
 */
export const navToneClass: Record<NavTone, string> = {
  accent: 'bg-accent text-on-accent',
  highlight: 'bg-on-highlight text-highlight',
  warning: 'bg-warning text-warning-soft',
};
