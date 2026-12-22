import { Link, useLocation } from 'react-router-dom';
import { t } from '../i18n';
import { cx } from '../ui';
import { useBottomNavHidden } from './chrome';
import { useKeyboardOpen } from './keyboard';
import { isNavActive, navItems } from './nav';

/**
 * Floating dark navigation bar, icon with a short word below (U33). Generated from feature manifests.
 * Sizes are in pixels, so all six items fit on 360 px even with large system text (U21, decision 264):
 * at 360 px each item is 50 px wide, the longest word ("Rezepte") needs 48 px.
 * Hidden while the on-screen keyboard is open, so it does not sit on top of the form (`visibility` only:
 * the page keeps its bottom padding and nothing else moves). Not shown while a page hides it for its own
 * action bar (`useHideBottomNav`, decision 184).
 */
export function BottomNav() {
  const { pathname } = useLocation();
  const items = navItems('main');
  const keyboard = useKeyboardOpen();
  const hidden = useBottomNavHidden();
  if (hidden) return null;
  return (
    <nav
      aria-label={t.nav.mainNavigation}
      aria-hidden={keyboard || undefined}
      inert={keyboard || undefined}
      data-keyboard={keyboard ? 'open' : undefined}
      className={cx('fixed inset-x-[12px] z-40 mx-auto max-w-md', keyboard && 'invisible')}
      style={{ bottom: 'max(env(safe-area-inset-bottom), 12px)' }}
    >
      <ul className="flex h-[68px] items-center justify-around gap-[4px] rounded-nav bg-nav px-[8px] shadow-xl shadow-black/15">
        {items.map((item) => {
          const active = isNavActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.path} className="min-w-0 flex-1">
              <Link
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex h-[56px] w-full flex-col items-center justify-center gap-[2px] rounded-control transition',
                  active ? 'bg-accent text-on-accent' : 'text-nav-inactive',
                )}
              >
                <Icon size={22} strokeWidth={2} aria-hidden />
                <span className="max-w-full truncate text-[12px] leading-[14px] font-semibold">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
