import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

export type PageComponent = ComponentType | LazyExoticComponent<ComponentType>;

export interface FeatureRoute {
  /** Hash route path, e.g. "/recipes/:id". */
  path: string;
  component: PageComponent;
  /** Hide the bottom navigation (e.g. cooking mode). */
  fullscreen?: boolean;
}

/**
 * Colour of the round symbol on "Mehr" (decision 175). The token pairs are in `navToneTokens`
 * (packages/shared/config/brand.ts), their contrast is tested in every scheme.
 */
export type NavTone = 'accent' | 'highlight' | 'warning';

export interface FeatureNav {
  label: string;
  icon: LucideIcon;
  /** Target path. */
  path: string;
  order: number;
  /** 'main' = bottom bar (max 5), 'more' = list under "Mehr". */
  placement: 'main' | 'more';
  /** Additional path prefixes that mark this nav item active. */
  activePrefixes?: string[];
  /** "Mehr": colour of the round symbol (default accent). */
  tone?: NavTone;
  /** "Mehr": hook with the number shown as a badge (nothing at 0 or while loading). */
  useBadge?: () => number | undefined;
  /** "Mehr": what the badge number means, read by screen readers (default: recipes to check). */
  badgeLabel?: { one: string; many: string };
  /** "Mehr": half-width card without the round symbol, next to the other compact items. */
  compact?: boolean;
}

/**
 * Every feature registers itself with a manifest. Router and navigation are
 * generated from these. New feature = new folder + one entry in features/index.ts.
 */
export interface FeatureManifest {
  id: string;
  routes: FeatureRoute[];
  nav?: FeatureNav[];
  /** Optional section in the settings page. */
  settingsSection?: { title: string; order: number; component: PageComponent };
  /** Synced collections this feature needs (documentation + sanity check). */
  collections?: string[];
}
