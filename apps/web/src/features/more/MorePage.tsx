import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { navItems } from '../../app/nav';
import { t } from '../../i18n';
import { Page, PageHeader, Wordmark } from '../../ui';
import { SyncBadge } from '../../app/SyncBadge';

export default function MorePage() {
  const items = navItems('more');
  return (
    <Page>
      <PageHeader title={t.nav.more} actions={<SyncBadge />} />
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
      <p className="meta mt-10 text-center">
        <Wordmark className="text-base text-text" /> · {t.common.appTagline}
      </p>
    </Page>
  );
}
