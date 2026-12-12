import { useRef, type ReactNode } from 'react';
import { Clock, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RecipeView } from '@recip/shared';
import { fmt, formatMinutes, t } from '../../../i18n';
import { setFavorite } from '../../../services/recipes';
import { CheckCircle, DietBadge, RecipeImage, cx } from '../../../ui';

export const LIST_ROW_HEIGHT = 104;
export const LIST_ROW_GAP = 16;
/** Grid cell: square image + title/meta block. */
export const gridRowHeight = (cellWidth: number) => Math.round(cellWidth + 64);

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
  layout?: 'list' | 'grid';
  /** Multi-select mode: the whole row toggles instead of navigating. */
  selecting?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  /** Long press starts the multi-select mode. */
  onLongPress?: () => void;
  /** Replaces the favourite button (e.g. "remove from collection"). */
  trailing?: ReactNode;
}

/** One recipe in list / grid. Fixed height (see LIST_ROW_HEIGHT) so that it can be windowed. */
export function RecipeRow({ view, cuisineLabel, layout = 'list', selecting, selected, onToggleSelect, onLongPress, trailing }: RecipeRowProps) {
  const { recipe } = view;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const longPressed = useRef(false);
  const grid = layout === 'grid';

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

  const body = (
    <>
      <div className={cx('relative shrink-0', grid ? 'w-full' : 'h-[104px] w-[104px]')}>
        <RecipeImage recipe={recipe} className={grid ? 'aspect-square w-full' : 'h-[104px] w-[104px]'} />
        {selecting && (
          <span className="absolute top-1.5 left-1.5 rounded-full bg-bg/80 p-0.5">
            <CheckCircle checked={!!selected} size={24} />
          </span>
        )}
      </div>
      <div className={cx('flex min-w-0 flex-1 flex-col', grid ? 'mt-2 h-14' : 'gap-1 py-1 pr-11')}>
        <h3 className={cx('line-clamp-2 leading-snug font-bold', grid ? 'text-sm' : 'text-[0.95rem]')}>{recipe.title}</h3>
        <Meta view={view} cuisineLabel={cuisineLabel} />
        {!grid && (
          <div className="mt-auto flex items-center gap-2 pt-1">
            <DietBadge diet={recipe.diet} unsure={recipe.dietUnsure} />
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

  const rowCls = cx('flex min-w-0 text-left', grid ? 'flex-col' : 'h-[104px] items-start gap-3.5');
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
    <div className={cx('relative', grid ? 'h-full' : 'h-[104px]', selecting && selected && 'rounded-image ring-2 ring-accent ring-offset-2 ring-offset-bg')}>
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
              'absolute flex h-11 w-11 items-center justify-center rounded-full',
              grid ? 'top-1 right-1 bg-bg/80 backdrop-blur' : 'top-0 right-0',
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
