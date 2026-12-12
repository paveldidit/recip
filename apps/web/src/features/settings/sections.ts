import { lazy } from 'react';
import { Archive, BookOpen, Cloud, Code, Globe, HardDrive, Palette, QrCode, UserRound, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { PageComponent } from '../../app/feature';
import { t } from '../../i18n';

export interface SettingsSectionDef {
  id: string;
  title: string;
  hint?: string;
  icon: LucideIcon;
  order: number;
  component: PageComponent;
  /** Not in the settings list; reachable by its address (and a link elsewhere). */
  hidden?: boolean;
}

const S = t.settings.sections;
const H = t.settings.sectionHints;

/** Built-in settings sections (each is its own sub page /settings/<id>). */
export const builtInSections: SettingsSectionDef[] = [
  { id: 'display', title: S.display, hint: H.display, icon: Palette, order: 5, component: lazy(() => import('./sections/DisplaySection')) },
  { id: 'sync', title: S.sync, hint: H.sync, icon: Cloud, order: 10, component: lazy(() => import('./sections/SyncSection')) },
  { id: 'pair', title: S.pair, hint: H.pair, icon: QrCode, order: 20, component: lazy(() => import('./sections/PairSection')) },
  { id: 'profile', title: S.profile, hint: H.profile, icon: UserRound, order: 30, component: lazy(() => import('./sections/ProfileSection')) },
  { id: 'worker', title: S.worker, hint: H.worker, icon: Globe, order: 40, component: lazy(() => import('./sections/WorkerSection')) },
  { id: 'catalog', title: S.catalog, hint: H.catalog, icon: BookOpen, order: 50, component: lazy(() => import('./sections/CatalogSection')) },
  { id: 'cuisines', title: S.cuisines, hint: H.cuisines, icon: UtensilsCrossed, order: 60, component: lazy(() => import('./sections/CuisinesSection')) },
  { id: 'backup', title: S.backup, hint: H.backup, icon: Archive, order: 70, component: lazy(() => import('./sections/BackupSection')) },
  { id: 'storage', title: S.storage, hint: H.storage, icon: HardDrive, order: 80, component: lazy(() => import('./sections/StorageSection')) },
  // developer tool, linked from the import worker section (docs/extending/page-structure.md)
  { id: 'developer', title: S.developer, hint: H.developer, icon: Code, order: 900, hidden: true, component: lazy(() => import('./sections/DeveloperSection')) },
];
