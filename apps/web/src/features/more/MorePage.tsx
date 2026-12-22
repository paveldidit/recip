import { ChevronRight, Save, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { FeatureNav } from '../../app/feature';
import { navItems } from '../../app/nav';
import { SyncBadge } from '../../app/SyncBadge';
import { fmt, plural, t } from '../../i18n';
import { Avatar, Page, cx } from '../../ui';
import { useBackupStatus } from '../../services/backup';
import { useCurrentProfile } from '../../services/settings';
import { useLibraryCounts } from '../../services/stats';
import { navToneClass } from './tones';

const M = t.more;

/**
 * "Mehr" (decisions 173–176): header with sync state and profile picture, a bar with three
 * numbers, one card per area (colour and badge come from the nav manifests), settings and help
 * as half cards, and the last backup at the bottom.
 */
export default function MorePage() {
  const items = navItems('more');
  const full = items.filter((i) => !i.compact);
  const compact = items.filter((i) => i.compact);
  const me = useCurrentProfile();
  return (
    <Page className="flex flex-col">
      {/* own header: with large text the sync state and the picture move below the title (it never gets squeezed) */}
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-5 pb-4">
        <h1 className="page-title mr-auto">{t.nav.more}</h1>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          <SyncBadge ago className="min-w-0" />
          <Link
            to="/settings/profile"
            aria-label={me ? fmt(M.profile, { name: me.name }) : M.profileNone}
            className="flex h-11 w-11 items-center justify-center rounded-full"
            data-testid="more-profile"
          >
            <Avatar profileId={me?.id} size={44} />
          </Link>
        </div>
      </header>

      <StatsBar />

      <ul className="mt-3 space-y-2">
        {full.map((item) => (
          <li key={item.path}>
            <AreaCard item={item} />
          </li>
        ))}
      </ul>
      {compact.length > 0 && (
        // two columns on every phone at normal text size; with large text one (decision 247)
        <ul className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
          {compact.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.path} className="min-w-0">
                <Link to={item.path} className="flex h-full min-h-12 items-center gap-2.5 rounded-card bg-surface px-3.5 py-2 font-bold">
                  <Icon size={22} className="shrink-0 text-accent-strong" aria-hidden />
                  <span className="min-w-0 hyphens-auto break-words">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <BackupLine />
    </Page>
  );
}

function StatsBar() {
  const c = useLibraryCounts();
  const tiles = [
    { label: M.statRecipes, n: c?.recipes, to: '/', strong: false, id: 'recipes' },
    { label: M.statCollections, n: c?.collections, to: '/collections', strong: false, id: 'collections' },
    { label: M.statInbox, n: c?.inbox, to: '/import/inbox', strong: (c?.inbox ?? 0) > 0, id: 'inbox' },
  ];
  return (
    <nav aria-label={M.stats}>
      {/* three columns on every phone at normal text size; with large text fewer (decision 247) */}
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-2">
        {tiles.map((tile) => (
          <li key={tile.id} className="min-w-0">
            <Link
              to={tile.to}
              data-testid={`more-stat-${tile.id}`}
              aria-label={tile.n === undefined ? tile.label : fmt(M.statLabel, { n: tile.n, label: tile.label })}
              className={cx(
                'flex h-full min-h-16 flex-col justify-center rounded-card px-3 py-2.5',
                tile.strong ? 'bg-accent-soft text-accent-strong' : 'bg-surface',
              )}
            >
              <span className="text-2xl leading-tight font-extrabold tabular-nums" aria-hidden>
                {tile.n ?? '–'}
              </span>
              <span className={cx('text-sm hyphens-auto break-words', tile.strong ? 'font-semibold' : 'text-muted')} aria-hidden>
                {tile.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function AreaCard({ item }: { item: FeatureNav }) {
  const Icon = item.icon;
  return (
    // circle, gap and padding keep their pixel size with large text, so the label keeps its room (decision 247);
    // 56 px high so five cards fit without scrolling (decision 258)
    <Link to={item.path} className="flex min-h-14 items-center gap-[min(0.875rem,14px)] rounded-card bg-surface px-[min(0.875rem,14px)] py-1.5">
      <span className={cx('flex h-[min(2.75rem,44px)] w-[min(2.75rem,44px)] shrink-0 items-center justify-center rounded-full', navToneClass[item.tone ?? 'accent'])}>
        <Icon size={22} strokeWidth={2.3} aria-hidden />
      </span>
      <span className="min-w-0 flex-1 font-bold hyphens-auto break-words">{item.label}</span>
      {item.useBadge && <CountBadge useCount={item.useBadge} label={item.badgeLabel ?? M.badge} />}
      <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

/** Own component so the badge hook of a nav item is always called the same way. */
function CountBadge({ useCount, label }: { useCount: () => number | undefined; label: { one: string; many: string } }) {
  const n = useCount();
  if (!n) return null;
  return (
    <span data-testid="more-badge" className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-sm font-extrabold text-on-accent">
      <span aria-hidden>{n}</span>
      <span className="sr-only">{plural(label, n)}</span>
    </span>
  );
}

/** Last backup as a link at the bottom; in the warning colour when a backup is due (no sync, decision 176). */
function BackupLine() {
  const b = useBackupStatus();
  if (!b) return null;
  const when = b.last ? fmt(M.backupLast, { date: new Date(b.last).toLocaleDateString('de-DE') }) : M.backupNever;
  return <div className="mt-auto pt-4">{b.due ? <DueLink when={when} /> : <PlainLink when={when} />}</div>;
}

function DueLink({ when }: { when: string }) {
  return (
      <Link
        to="/settings/backup"
        data-testid="more-backup"
        data-due="true"
        className="flex min-h-11 items-start gap-2 rounded-card bg-warning-soft p-3 text-sm text-warning"
      >
        <TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          {M.backupDue} {when}. <span className="font-bold underline">{M.backupAction}</span>
        </span>
      </Link>
  );
}

function PlainLink({ when }: { when: string }) {
  return (
    <Link
      to="/settings/backup"
      data-testid="more-backup"
      className="flex min-h-11 items-center justify-center gap-2 text-center text-sm text-muted"
    >
      <Save size={16} className="shrink-0" aria-hidden />
      <span>{when}</span>
    </Link>
  );
}
