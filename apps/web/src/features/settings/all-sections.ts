import { Puzzle } from 'lucide-react';
import { features } from '../index';
import { builtInSections, type SettingsSectionDef } from './sections';

/** Built-in sections + sections contributed by other features (manifest.settingsSection). */
export function allSettingsSections(): SettingsSectionDef[] {
  const fromFeatures: SettingsSectionDef[] = features
    .filter((f) => f.settingsSection)
    .map((f) => ({ id: `feature-${f.id}`, title: f.settingsSection!.title, icon: Puzzle, order: f.settingsSection!.order, component: f.settingsSection!.component }));
  return [...builtInSections, ...fromFeatures].sort((a, b) => a.order - b.order);
}
