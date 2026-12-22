import { ChevronRight, Puzzle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fmt, t } from '../../i18n';
import { useAppVersion } from '../../services/app-version';
import { Page, PageHeader } from '../../ui';
import { allSettingsSections } from './all-sections';
import { HomeScreenHint } from './components/HomeScreenHint';

/**
 * Which version runs, small and grey at the very bottom (decision 254). A tap opens "Neu in reciP" (decision 268).
 * The line looks as before; an invisible layer makes the link 44 px high without moving anything.
 */
function AppVersionLine() {
  const { built, updateWaiting } = useAppVersion();
  if (!built) return null;
  const line = fmt(t.settings.appVersion.built, { date: built }) + (updateWaiting ? ` · ${t.settings.appVersion.updateWaiting}` : '');
  return (
    <p className="meta relative mt-6 text-xs" data-testid="app-version">
      <Link
        to="/changelog"
        aria-label={fmt(t.changelog.versionLink, { line })}
        className="after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']"
      >
        {line}
      </Link>
    </p>
  );
}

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
      <AppVersionLine />
    </Page>
  );
}
