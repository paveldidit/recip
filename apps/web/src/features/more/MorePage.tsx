import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { navItems } from '../../app/nav';
import { t } from '../../i18n';
import { Page, PageHeader } from '../../ui';
import { SyncBadge } from '../../app/SyncBadge';
import { fmt } from '../../i18n';
import { useBackupReminder } from '../../services/backup';

export default function MorePage() {
  const items = navItems('more');
  const reminder = useBackupReminder();
  const R = t.settings.backupReminder;
  return (
    <Page>
      <PageHeader title={t.nav.more} actions={<SyncBadge />} />
      {reminder && (
        <div role="note" className="mb-4 rounded-card bg-warning-soft p-4 text-warning">
          <p>{R.text}</p>
          <p className="mt-1 font-semibold">
            {reminder.last === 'never' ? R.never : fmt(R.last, { date: new Date(reminder.last).toLocaleDateString('de-DE') })}
          </p>
          <Link to="/settings/backup" className="mt-2 inline-flex min-h-11 items-center gap-1 font-bold underline">
            {R.action}
            <ChevronRight size={18} aria-hidden />
          </Link>
        </div>
      )}
      <ul className="divide-y divide-divider">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.path}>
              <Link to={item.path} className="flex min-h-14 items-center gap-4 py-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-control bg-accent-soft text-accent-strong">
                  <Icon size={22} aria-hidden />
                </span>
                <span className="flex-1 font-semibold">{item.label}</span>
                <ChevronRight size={20} className="text-muted" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
