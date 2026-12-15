import { Registry, type ImportProvider } from '@recip/shared';
import { FileStack, Images, Link2, MessageSquareText, Pencil, ScanText, type LucideIcon } from 'lucide-react';
import { t } from '../../i18n';

/**
 * Import paths shown on the import hub. New path = one `register()` entry here
 * plus a route in manifest.ts (see docs/extending).
 */
export const importProviders = new Registry<ImportProvider>('import providers');

importProviders.registerAll([
  { id: 'url', label: t.import.providers.url.label, description: t.import.providers.url.description, icon: 'Link2', route: '/import/url', order: 10 },
  { id: 'bulk', label: t.import.providers.bulk.label, description: t.import.providers.bulk.description, icon: 'FileStack', route: '/import/bulk', order: 20 },
  // decisions 223–225: works offline, no import service and no AI capability needed
  { id: 'ai-chat', label: t.import.providers.chat.label, description: t.import.providers.chat.description, icon: 'MessageSquareText', route: '/import/chat', order: 25 },
  { id: 'screenshot', label: t.import.providers.screenshot.label, description: t.import.providers.screenshot.description, icon: 'ScanText', route: '/import/screenshot', order: 30 },
  {
    id: 'screenshots-batch',
    label: t.import.providers.screenshotsBatch.label,
    description: t.import.providers.screenshotsBatch.description,
    icon: 'Images',
    route: '/import/screenshots-batch',
    order: 40,
  },
  { id: 'manual', label: t.import.providers.manual.label, description: t.import.providers.manual.description, icon: 'Pencil', route: '/recipes/new', order: 90 },
]);

const icons: Record<string, LucideIcon> = { Link2, FileStack, ScanText, Images, Pencil, MessageSquareText };

/** Icon for a provider (by the name stored in the provider). */
export function providerIcon(name: string): LucideIcon {
  return icons[name] ?? Link2;
}
