import type { ReactNode } from 'react';
import { Check, Monitor, Moon, Pencil, Plus, Sun } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fmt, t } from '../../../i18n';
import { Button, Chip, Section, Toggle, cx, toast } from '../../../ui';
import { choosePalette, derivePalette, palettesFull, usePalettes } from '../../../services/palettes';
import { setLocal, useLocalSetting } from '../../../services/settings';
import { isAndroid, isStandalone } from '../../../services/storage';
import {
  colorSchemes,
  customSchemeId,
  resolvedScheme,
  setColorScheme,
  setThemePreference,
  useCachedPalette,
  useColorSchemeId,
  useThemePreference,
  type ThemePreference,
} from '../../../services/theme';

const T = t.settings.display;
const P = t.settings.palette;
const options: { id: ThemePreference; icon: typeof Sun }[] = [
  { id: 'light', icon: Sun },
  { id: 'dark', icon: Moon },
  { id: 'system', icon: Monitor },
];
const groups = ['natural', 'plain', 'bold'] as const;
// two columns; one when large text no longer fits half the width (decision 270)
const cardGrid = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(9rem,calc(50%-2px))),1fr))] gap-[4px]';

/** Colours a card shows. */
type CardColors = Record<'bg' | 'surface' | 'border' | 'text' | 'accent' | 'onAccent' | 'highlight' | 'nav', string>;

/** The colours in use right now, for the card of a deleted palette (its own record is gone). */
const currentColors: CardColors = {
  bg: 'var(--recip-bg)',
  surface: 'var(--recip-surface)',
  border: 'var(--recip-border)',
  text: 'var(--recip-text)',
  accent: 'var(--recip-accent)',
  onAccent: 'var(--recip-on-accent)',
  highlight: 'var(--recip-highlight)',
  nav: 'var(--recip-nav)',
};

/** One scheme as a small preview card in its own colours (decision 76). */
function SchemeCard({
  name,
  label = name,
  colors: c,
  selected,
  onSelect,
  custom,
  note,
}: {
  name: string;
  label?: string;
  colors: CardColors;
  selected: boolean;
  onSelect: () => void;
  /** A name typed by a person: long words break. */
  custom?: boolean;
  note?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      className={cx('min-h-11 rounded-card border-2 p-2 text-left transition', custom && 'h-full w-full', selected ? 'border-accent' : 'border-transparent')}
    >
      {/* the preview shows the scheme's own colours, not the current ones */}
      <span className="block rounded-control p-3" style={{ background: c.bg, color: c.text, boxShadow: `inset 0 0 0 1px ${c.border}` }}>
        <span className="flex items-center justify-between gap-2">
          <span className={cx('font-bold', custom && 'min-w-0 [overflow-wrap:anywhere]')}>{name}</span>
          {selected && (
            <span className={cx('flex h-6 w-6 items-center justify-center rounded-full', custom && 'shrink-0')} style={{ background: c.accent, color: c.onAccent }}>
              <Check size={16} aria-hidden />
            </span>
          )}
        </span>
        {note && <span className="block text-sm">{note}</span>}
        {/* room for the pencil, which lies on the card as a button of its own */}
        <span className={cx('mt-3 flex gap-1.5', custom && !note && 'mr-[max(0px,calc(48px-0.75rem))]')} aria-hidden>
          <span className="h-7 flex-[2] rounded-chip" style={{ background: c.accent }} />
          <span className="h-7 flex-1 rounded-chip" style={{ background: c.highlight }} />
          <span className="h-7 flex-1 rounded-chip" style={{ background: c.surface }} />
          <span className="h-7 flex-1 rounded-chip" style={{ background: c.nav }} />
        </span>
      </span>
    </button>
  );
}

/** "Eigene": palettes of both phones, the one in use here, and the way to a new one (decisions 273, 274). */
function CustomSchemes({ mode, schemeId }: { mode: 'light' | 'dark'; schemeId: string }) {
  const navigate = useNavigate();
  const palettes = usePalettes();
  const used = useCachedPalette();
  // deleted, here or on the other phone, while this phone uses it: the colours stay until another scheme is chosen
  const deleted = palettes && used && !palettes.some((p) => p.id === used.id) ? used : undefined;
  const open = (path: string) => navigate(`/settings/palette/${path}`, { state: { fromDisplay: true } });

  return (
    <div>
      <h3 className="mb-1 font-semibold text-muted">{T.groups.custom}</h3>
      <div className={cardGrid}>
        {palettes?.map((p) => (
          <div key={p.id} className="relative">
            <SchemeCard name={p.name} colors={derivePalette(p)[mode]} selected={schemeId === customSchemeId(p.id)} onSelect={() => choosePalette(p)} custom />
            <button
              type="button"
              aria-label={fmt(P.edit, { name: p.name })}
              title={fmt(P.edit, { name: p.name })}
              onClick={() => open(p.id)}
              // centred on the row of colours at the bottom of the card
              className="absolute right-[calc(0.5rem+2px)] bottom-[calc(2.125rem-20px)] flex size-[44px] items-center justify-center rounded-control"
              style={{ color: derivePalette(p)[mode].text }}
            >
              <Pencil size={20} aria-hidden />
            </button>
          </div>
        ))}
        {deleted && (
          <SchemeCard name={deleted.name} label={fmt(P.deletedLabel, { name: deleted.name })} colors={currentColors} selected onSelect={() => undefined} custom note={P.deletedBadge} />
        )}
      </div>
      {deleted && <p className="meta mt-1">{P.deletedHint}</p>}
      <Button
        variant="secondary"
        icon={Plus}
        className="mt-2"
        // always tappable; at the limit it says why (decision 155)
        onClick={() => (palettes && palettesFull(palettes) ? toast(fmt(P.full, { n: palettes.length })) : open('new'))}
      >
        {P.add}
      </Button>
      <p className="meta mt-2">{P.addHint}</p>
    </div>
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
              <div className={cardGrid}>
                {colorSchemes
                  .filter((c) => c.group === g)
                  .map((c) => (
                    <SchemeCard key={c.id} name={T.schemes[c.id]} colors={c[mode]} selected={schemeId === c.id} onSelect={() => setColorScheme(c.id)} />
                  ))}
              </div>
            </div>
          ))}
          <CustomSchemes mode={mode} schemeId={schemeId} />
        </div>
        {/* Android bar colour comes from the manifest, only after a WebAPK update (decision 235) */}
        {isAndroid() && isStandalone() && <p className="meta mt-3">{T.navBarHint}</p>}
      </Section>
      <Section>
        <Toggle checked={german !== false} label={T.germanIngredients} description={T.germanIngredientsHint} onChange={(on) => void setLocal('germanIngredients', on)} />
      </Section>
    </>
  );
}
