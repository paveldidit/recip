import { ChevronRight, Puzzle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '../../i18n';
import { Page, PageHeader } from '../../ui';
import { allSettingsSections } from './all-sections';
import { HomeScreenHint } from './components/HomeScreenHint';

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title={t.settings.title} back />
      <HomeScreenHint className="mb-4" />
      <ul className="divide-y divide-divider">
        {allSettingsSections()
          .filter((s) => !s.hidden)
          .map((s) => {
            const Icon = s.icon ?? Puzzle;
            return (
              <li key={s.id}>
                <Link to={`/settings/${s.id}`} className="flex min-h-16 items-center gap-4 py-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
                    <Icon size={22} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words hyphens-auto">{s.title}</span>
                    {s.hint && <span className="meta block truncate">{s.hint}</span>}
                  </span>
                  <ChevronRight size={20} className="text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
      </ul>
    </Page>
  );
}
