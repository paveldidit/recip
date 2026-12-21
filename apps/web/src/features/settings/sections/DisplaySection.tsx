import { useEffect, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { fmt, t } from '../../../i18n';
import { Chip, Section, Toggle, cx } from '../../../ui';
import { setLocal, useLocalSetting } from '../../../services/settings';
import { isAndroid, isStandalone } from '../../../services/storage';
import {
  colorSchemes,
  readNavBarProbe,
  resolvedScheme,
  setColorScheme,
  setThemePreference,
  useColorSchemeId,
  useThemePreference,
  type ColorScheme,
  type NavBarProbe,
  type ThemePreference,
} from '../../../services/theme';

const T = t.settings.display;
const options: { id: ThemePreference; icon: typeof Sun }[] = [
  { id: 'light', icon: Sun },
  { id: 'dark', icon: Moon },
  { id: 'system', icon: Monitor },
];
const groups = ['natural', 'plain', 'bold'] as const;

/** One scheme as a small preview card in its own colours (decision 76). */
function SchemeCard({ scheme, mode, selected }: { scheme: ColorScheme; mode: 'light' | 'dark'; selected: boolean }) {
  const c = scheme[mode];
  const name = T.schemes[scheme.id as keyof typeof T.schemes];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={name}
      onClick={() => setColorScheme(scheme.id as Parameters<typeof setColorScheme>[0])}
      className={cx('min-h-11 rounded-card border-2 p-2 text-left transition', selected ? 'border-accent' : 'border-transparent')}
    >
      {/* the preview shows the scheme's own colours, not the current ones */}
      <span className="block rounded-control p-3" style={{ background: c.bg, color: c.text, boxShadow: `inset 0 0 0 1px ${c.border}` }}>
        <span className="flex items-center justify-between gap-2">
          <span className="font-bold">{name}</span>
          {selected && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ background: c.accent, color: c.onAccent }}>
              <Check size={16} aria-hidden />
            </span>
          )}
        </span>
        <span className="mt-3 flex gap-1.5" aria-hidden>
          <span className="h-7 flex-[2] rounded-chip" style={{ background: c.accent }} />
          <span className="h-7 flex-1 rounded-chip" style={{ background: c.highlight }} />
          <span className="h-7 flex-1 rounded-chip" style={{ background: c.surface }} />
          <span className="h-7 flex-1 rounded-chip" style={{ background: c.nav }} />
        </span>
      </span>
    </button>
  );
}

const P = T.navBarProbe;

function formatBuildTime(iso: string | undefined): string {
  const d = iso ? new Date(iso) : undefined;
  if (!d || Number.isNaN(d.getTime())) return P.unreadable;
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

/**
 * Small grey line with what reciP reports for the Android bar colour: colour and file of the current manifest, the
 * status-bar colour if it differs, build time and a waiting update (decision 246). Read again when scheme or mode change.
 */
function NavBarProbeLine({ refreshKey }: { refreshKey: string }) {
  const [probe, setProbe] = useState<NavBarProbe>();
  useEffect(() => {
    let cancelled = false;
    void readNavBarProbe().then((p) => {
      if (!cancelled) setProbe(p);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);
  if (!probe) return null;
  const color = probe.themeColor;
  const metaDiffers = probe.metaColor !== undefined && probe.metaColor.toLowerCase() !== color?.toLowerCase();
  const parts = [fmt(P.build, { date: formatBuildTime(probe.buildTime) })];
  if (probe.updateWaiting) parts.push(P.updateWaiting);
  return (
    <p className="meta mt-2 text-xs" data-testid="navbar-probe">
      {/* the swatch shows the reported value as measured, not a design colour (decision 246) */}
      {color && <span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-sm align-middle ring-1 ring-border" style={{ background: color }} />}
      {fmt(P.color, { color: color ?? P.unreadable, file: probe.manifestFile ?? P.unreadable })}
      {metaDiffers && ` · ${fmt(P.meta, { color: probe.metaColor ?? '' })}`}
      {` · ${parts.join(' · ')}`}
    </p>
  );
}

export default function DisplaySection() {
  const theme = useThemePreference();
  const schemeId = useColorSchemeId();
  const mode = resolvedScheme(theme);
  const german = useLocalSetting('germanIngredients');

  return (
    <>
      <Section title={T.theme}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={T.theme}>
          {options.map(({ id, icon: Icon }) => (
            <Chip key={id} role="radio" aria-checked={theme === id} aria-pressed={undefined} active={theme === id} className="min-h-11" onClick={() => setThemePreference(id)}>
              {theme !== id && <Icon size={16} aria-hidden />}
              {T.themes[id]}
            </Chip>
          ))}
        </div>
        <p className="meta mt-2">{T.themeHint}</p>
      </Section>
      <Section title={T.colorScheme}>
        <p className="meta mb-3">{T.colorSchemeHint}</p>
        <div role="radiogroup" aria-label={T.colorScheme} className="space-y-4">
          {groups.map((g) => (
            <div key={g}>
              <h3 className="mb-1 font-semibold text-muted">{T.groups[g]}</h3>
              <div className="grid grid-cols-2 gap-1">
                {colorSchemes
                  .filter((c) => c.group === g)
                  .map((c) => (
                    <SchemeCard key={c.id} scheme={c} mode={mode} selected={schemeId === c.id} />
                  ))}
              </div>
            </div>
          ))}
        </div>
        {/* Android bar colour comes from the manifest, only after a WebAPK update (decision 235) */}
        {isAndroid() && isStandalone() && (
          <>
            <p className="meta mt-3">{T.navBarHint}</p>
            <NavBarProbeLine refreshKey={`${schemeId}:${mode}`} />
          </>
        )}
      </Section>
      <Section>
        <Toggle checked={german !== false} label={T.germanIngredients} description={T.germanIngredientsHint} onChange={(on) => void setLocal('germanIngredients', on)} />
      </Section>
    </>
  );
}
