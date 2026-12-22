import { useRef, type ReactNode } from 'react';
import { Clock, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RecipeView } from '@recip/shared';
import { fmt, formatMinutes, t } from '../../../i18n';
import { setFavorite } from '../../../services/recipes';
import { CheckCircle, DietBadge, RecipeImage, cx } from '../../../ui';
import type { ListView } from '../../../domain/list-views';
import { longWords } from '../lib/long-words';

export const LIST_ROW_HEIGHT = 104;
export const LIST_ROW_GAP = 16;
/** Compact: 56 px image, one-line title (decision 170). */
export const COMPACT_ROW_HEIGHT = 64;
/** Text only: still a 44 px+ touch target with large system text. */
export const TEXT_ROW_HEIGHT = 48;
/** Grid cell: square image + title/meta block. */
export const gridRowHeight = (cellWidth: number) => Math.round(cellWidth + 64);
/** Gap between the two grid columns (VirtualList default). */
const GRID_COLUMN_GAP = 12;

/** Fixed row height per layout for VirtualList (the grid depends on the list width). */
export function rowHeightFor(layout: ListView): number | ((width: number) => number) {
  switch (layout) {
    case 'grid':
      return (w) => gridRowHeight((w - GRID_COLUMN_GAP) / 2);
    case 'compact':
      return COMPACT_ROW_HEIGHT;
    case 'text':
      return TEXT_ROW_HEIGHT;
    default:
      return LIST_ROW_HEIGHT;
  }
}

/** Vertical gap between rows per layout; text rows sit on dividing lines instead. */
export function rowGapFor(layout: ListView): number {
  return layout === 'grid' ? 16 : layout === 'compact' ? 8 : layout === 'text' ? 0 : LIST_ROW_GAP;
}

export const formatRating = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v);

function Meta({ view, cuisineLabel }: { view: RecipeView; cuisineLabel?: string | undefined }) {
  const r = view.recipe;
  const time = r.totalTimeMin ?? r.prepTimeMin;
  return (
    <p className="meta flex min-w-0 items-center gap-1 truncate">
      {time ? (
        <>
          <Clock size={13} aria-hidden className="shrink-0" />
          <span>{formatMinutes(time)}</span>
        </>
      ) : null}
      {time && cuisineLabel ? <span aria-hidden>·</span> : null}
      {cuisineLabel ? <span className="truncate">{cuisineLabel}</span> : null}
    </p>
  );
}

export interface RecipeRowProps {
  view: RecipeView;
  cuisineLabel?: string | undefined;
  layout?: ListView;
  /** Multi-select mode: the whole row toggles instead of navigating. */
  selecting?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  /** Long press starts the multi-select mode. */
  onLongPress?: () => void;
  /** Replaces the favourite button (e.g. "remove from collection"). */
  trailing?: ReactNode;
}

/** One recipe in one of the list views. Fixed height per layout (see rowHeightFor) so that it can be windowed; taller content (large system text) is measured by VirtualList. */
export function RecipeRow({ view, cuisineLabel, layout = 'list', selecting, selected, onToggleSelect, onLongPress, trailing }: RecipeRowProps) {
  const { recipe } = view;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const longPressed = useRef(false);
  const grid = layout === 'grid';
  const compact = layout === 'compact';
  const text = layout === 'text';
  const time = recipe.totalTimeMin ?? recipe.prepTimeMin;

  const startPress = () => {
    if (!onLongPress || selecting) return;
    longPressed.current = false;
    timer.current = setTimeout(() => {
      longPressed.current = true;
      navigator.vibrate?.(15);
      onLongPress();
    }, 500);
  };
  const cancelPress = () => clearTimeout(timer.current);

  // Decision 194: list, compact and text show the circle as its own column left of the row (mail pattern);
  // the grid keeps it on the photo in a square, opaque holder of fixed size (no oval, nothing shining through).
  const check =
    selecting &&
    (grid ? (
      <span data-select-circle className="absolute top-1.5 left-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-bg">
        <CheckCircle checked={!!selected} size={24} />
      </span>
    ) : (
      <span data-select-circle className="flex h-[min(1.5rem,24px)] w-[min(1.5rem,24px)] shrink-0 items-center justify-center self-center">
        <CheckCircle checked={!!selected} size={24} />
      </span>
    ));

  // Decision 217 (F27): the selection ring sits only around the photo/thumbnail (or its placeholder), not around the
  // text. A ring is a box-shadow, so selecting never changes any size. Text only keeps the soft background.
  const ring = selecting && selected && !text ? 'rounded-image ring-2 ring-accent ring-offset-2 ring-offset-bg' : undefined;

  const body = text ? (
    <>
      {check}
      <h3 className="min-w-0 flex-1 truncate text-[0.95rem] leading-tight font-semibold">{recipe.title}</h3>
      {time ? <span className="meta shrink-0 whitespace-nowrap">{formatMinutes(time)}</span> : null}
    </>
  ) : compact ? (
    <>
      {check}
      <div data-select-ring={selecting ? '' : undefined} className={cx('relative h-14 w-14 shrink-0', ring)}>
        <RecipeImage recipe={recipe} className="h-14 w-14" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        <h3 className="truncate text-[0.95rem] leading-snug font-bold">{recipe.title}</h3>
        {time ? <p className="meta truncate">{formatMinutes(time)}</p> : null}
      </div>
    </>
  ) : (
    <>
      {!grid && check}
      <div data-select-ring={selecting ? '' : undefined} className={cx('relative shrink-0', grid ? 'w-full' : 'h-[104px] w-[104px]', ring)}>
        <RecipeImage recipe={recipe} className={grid ? 'aspect-square w-full' : 'h-[104px] w-[104px]'} />
        {grid && check}
      </div>
      <div className={cx('flex min-w-0 flex-1 flex-col', grid ? 'mt-2 h-14' : cx('gap-1 py-1 pr-[min(2.75rem,44px)]', selecting && '@max-[16rem]:pr-0'))}>
        {/* list with large text: hyphens and a third line (decision 275); the row is the container, so the selection
            circle does not change how a title breaks */}
        <h3 lang={recipe.language} className={cx('line-clamp-2 leading-snug font-bold', grid ? 'text-sm break-words' : cx('text-[0.95rem] @max-[16rem]:line-clamp-3', longWords))}>
          {recipe.title}
        </h3>
        <Meta view={view} cuisineLabel={cuisineLabel} />
        {!grid && (
          // with large text (decision 276): the badge may use the room below the star (no star while selecting) and is
          // hyphenated when it is still too wide; the average moves below it
          <div className={cx('mt-auto flex items-center gap-2 pt-1 @max-[16rem]:flex-wrap @max-[16rem]:gap-1', !selecting && '@max-[16rem]:-mr-[min(2.75rem,44px)]')}>
            <DietBadge diet={recipe.diet} unsure={recipe.dietUnsure} className="@max-[16rem]:min-w-0 @max-[16rem]:rounded-nav @max-[16rem]:px-[min(0.75rem,12px)] @max-[16rem]:wrap-anywhere @max-[16rem]:hyphens-auto" />
            {view.avgRating !== undefined && (
              <span className="meta font-semibold" aria-label={fmt(t.recipes.ratingAvg, { v: formatRating(view.avgRating) })}>
                Ø {formatRating(view.avgRating)}
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );

  const rowCls = cx(
    'flex min-w-0 text-left',
    grid && 'flex-col',
    // min-height: with large system text the text column is taller; VirtualList measures it (F19)
    layout === 'list' && 'min-h-[104px] items-start gap-[min(0.875rem,14px)]',
    compact && 'h-16 items-center gap-3 pr-[min(2.75rem,44px)]',
    text && 'h-12 items-center gap-3 pr-[min(2.75rem,44px)] pl-1',
  );
  const pressProps = {
    onPointerDown: startPress,
    onPointerUp: cancelPress,
    onPointerLeave: cancelPress,
    onPointerCancel: cancelPress,
    onContextMenu: (e: React.MouseEvent) => {
      if (onLongPress) e.preventDefault();
    },
  };

  return (
    <div
      className={cx(
        'relative', layout === 'list' ? '@container min-h-[104px]' : 'h-full',
        text && 'border-b border-divider',
        selecting && selected && text && 'bg-accent-soft',
      )}
    >
      {selecting ? (
        <button type="button" role="checkbox" aria-checked={!!selected} aria-label={fmt(t.recipes.selectRecipe, { title: recipe.title })} className={cx(rowCls, 'w-full')} onClick={onToggleSelect}>
          {body}
        </button>
      ) : (
        <Link
          to={`/recipes/${recipe.id}`}
          className={cx(rowCls, 'w-full select-none [-webkit-touch-callout:none]')} // no iOS link menu on long press (selection mode, section 3)
          draggable={false}
          {...pressProps}
          onClick={(e) => {
            if (longPressed.current) {
              e.preventDefault();
              longPressed.current = false;
            }
          }}
        >
          {body}
        </Link>
      )}
      {!selecting &&
        (trailing ?? (
          <button
            type="button"
            aria-label={view.isFavorite ? t.recipes.favoriteRemove : t.recipes.favoriteAdd}
            aria-pressed={view.isFavorite}
            className={cx(
              // 44 px as at normal text size (decision 247)
              'absolute flex h-[min(2.75rem,44px)] w-[min(2.75rem,44px)] items-center justify-center rounded-full',
              grid ? 'top-1 right-1 bg-bg/80 backdrop-blur' : layout === 'list' ? 'top-0 right-0' : 'top-1/2 right-0 -translate-y-1/2',
              view.isFavorite ? 'text-accent' : 'text-muted',
            )}
            onClick={() => void setFavorite(recipe.id, !view.isFavorite)}
          >
            <Star size={22} strokeWidth={1.8} className={view.isFavorite ? 'fill-accent' : ''} aria-hidden />
          </button>
        ))}
    </div>
  );
}
