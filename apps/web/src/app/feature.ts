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
