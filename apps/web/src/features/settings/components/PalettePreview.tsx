import type { CSSProperties } from 'react';
import { CalendarDays, ChefHat, House, Palette as PaletteIcon, ShoppingBasket } from 'lucide-react';
import { schemeVars } from '@recip/shared/brand';
import { t } from '../../../i18n';
import type { PaletteScheme } from '../../../services/palettes';

const P = t.settings.palette.preview;

/**
 * A small piece of the app in the colours of the palette. Only a picture: sizes are in pixels, so it stays small while
 * it sticks to the top, also with large text (decision 271). The token classes read the variables set on the wrapper.
 */
function Sample({ scheme, mode }: { scheme: PaletteScheme; mode: 'light' | 'dark' }) {
  return (
    <div
      className="min-w-0 flex-1 overflow-hidden rounded-[14px] bg-bg p-[8px] text-text ring-1 ring-border"
      style={schemeVars(scheme[mode], scheme.placeholders[mode]) as CSSProperties}
      data-preview={mode}
    >
      <div className="flex items-center justify-between gap-[4px]">
        <span className="truncate text-[15px] leading-[20px] font-extrabold">{P.title}</span>
        <span className="flex size-[20px] shrink-0 items-center justify-center rounded-full bg-on-highlight text-highlight">
          <PaletteIcon size={12} />
        </span>
      </div>
      <div className="mt-[6px] flex gap-[4px] text-[11px] leading-[14px] font-semibold">
        <span className="rounded-[7px] border border-accent bg-accent-soft px-[6px] py-[2px] text-accent-strong">{P.tabs[0]}</span>
        <span className="truncate rounded-[7px] border border-border px-[6px] py-[2px]">{P.tabs[1]}</span>
      </div>
      <div className="mt-[6px] flex items-center gap-[6px] rounded-[10px] bg-surface p-[5px]">
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[8px] bg-placeholder-1 text-accent-strong">
          <ChefHat size={16} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[12px] leading-[16px] font-bold">{P.recipe}</span>
          <span className="block truncate text-[11px] leading-[14px] text-muted">{P.recipeMeta}</span>
        </span>
      </div>
      <div className="mt-[6px] truncate rounded-[9px] bg-accent px-[6px] py-[5px] text-center text-[12px] leading-[16px] font-bold text-on-accent">{P.button}</div>
      <div className="mt-[6px] flex justify-around rounded-[11px] bg-nav p-[4px] text-nav-inactive">
        {[House, CalendarDays, ShoppingBasket].map((Icon, i) => (
          <span key={i} className={i === 0 ? 'rounded-[8px] bg-accent px-[9px] py-[4px] text-on-accent' : 'px-[9px] py-[4px]'}>
            <Icon size={14} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Light and dark next to each other. Sticks to the top where the screen is high enough. */
export function PalettePreview({ scheme }: { scheme: PaletteScheme }) {
  return (
    <div
      role="img"
      aria-label={P.label}
      data-testid="palette-preview"
      className="top-[calc(env(safe-area-inset-top)+var(--recip-timer-bar,0px))] z-10 -mx-1 flex gap-[8px] bg-bg px-1 py-[8px] [@media(min-height:560px)]:sticky"
    >
      <Sample scheme={scheme} mode="light" />
      <Sample scheme={scheme} mode="dark" />
    </div>
  );
}
