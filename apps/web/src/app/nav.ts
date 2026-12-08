import { features } from '../features';
import type { FeatureNav } from './feature';

export function navItems(placement: FeatureNav['placement']): FeatureNav[] {
  return features
    .flatMap((f) => f.nav ?? [])
    .filter((n) => n.placement === placement)
    .sort((a, b) => a.order - b.order);
}

export function isNavActive(item: FeatureNav, pathname: string): boolean {
  if (item.path === '/') return pathname === '/' || (item.activePrefixes ?? []).some((p) => pathname.startsWith(p));
  return pathname === item.path || pathname.startsWith(item.path + '/') || (item.activePrefixes ?? []).some((p) => pathname.startsWith(p));
}
