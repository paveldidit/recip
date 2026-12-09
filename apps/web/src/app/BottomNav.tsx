import { Link, useLocation } from 'react-router-dom';
import { t } from '../i18n';
import { cx } from '../ui';
import { useKeyboardOpen } from './keyboard';
import { isNavActive, navItems } from './nav';

/**
 * Floating dark navigation bar, icons only (with aria-labels). Generated from feature manifests.
 * Hidden while the on-screen keyboard is open, so it does not sit on top of the form (`visibility` only:
 * the page keeps its bottom padding and nothing else moves).
 */
export function BottomNav() {
  const { pathname } = useLocation();
  const items = navItems('main');
  const keyboard = useKeyboardOpen();
  return (
    <nav
      aria-label={t.nav.mainNavigation}
      aria-hidden={keyboard || undefined}
      inert={keyboard || undefined}
      data-keyboard={keyboard ? 'open' : undefined}
      className={cx('fixed inset-x-3 z-40 mx-auto max-w-md', keyboard && 'invisible')}
      style={{ bottom: 'max(env(safe-area-inset-bottom), 12px)' }}
    >
      <ul className="flex h-[64px] items-center justify-around rounded-nav bg-nav px-2 shadow-xl shadow-black/15">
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
                  'flex size-[48px] items-center justify-center rounded-control transition',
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
