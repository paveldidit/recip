import { Link, useLocation } from 'react-router-dom';
import { t } from '../i18n';
import { cx } from '../ui';
import { isNavActive, navItems } from './nav';

/** Floating dark navigation bar, icons only (with aria-labels). Generated from feature manifests. */
export function BottomNav() {
  const { pathname } = useLocation();
  const items = navItems('main');
  return (
    <nav
      aria-label={t.nav.mainNavigation}
      className="fixed inset-x-3 z-40 mx-auto max-w-md"
      style={{ bottom: 'max(env(safe-area-inset-bottom), 12px)' }}
    >
      <ul className="flex h-16 items-center justify-around rounded-nav bg-nav px-2 shadow-xl shadow-black/15">
        {items.map((item) => {
          const active = isNavActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.path}>
              <Link
                to={item.path}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex h-12 w-12 items-center justify-center rounded-control transition',
                  active ? 'bg-accent text-on-accent' : 'text-nav-inactive',
                )}
              >
                <Icon size={24} strokeWidth={2} aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
