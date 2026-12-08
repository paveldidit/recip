import type { Recipe } from '@recip/shared';
import { useImageUrl } from '../services/images';
import { iconByName } from './icons';
import { cx } from './cx';
import { cuisineVisual } from './cuisine-visual';

/**
 * Recipe image with placeholder. Without an image a calm gradient per cuisine
 * with a matching icon is shown – never a "broken image".
 */
export function RecipeImage({
  recipe,
  variant = 'thumb',
  className,
  rounded = true,
}: {
  recipe: Pick<Recipe, 'id' | 'title' | 'image' | 'imageThumb' | 'imagePlaceholder' | 'cuisine'>;
  variant?: 'thumb' | 'full';
  className?: string;
  rounded?: boolean;
}) {
  const name = variant === 'thumb' ? (recipe.imageThumb ?? recipe.image) : (recipe.image ?? recipe.imageThumb);
  const fallbackName = variant === 'full' ? recipe.imageThumb : undefined;
  const url = useImageUrl(name);
  const fallbackUrl = useImageUrl(url ? undefined : fallbackName);
  const src = url ?? fallbackUrl;
  const v = cuisineVisual(recipe.cuisine, recipe.id);
  const Icon = iconByName(v.icon);
  const ph = recipe.imagePlaceholder;
  return (
    <div
      className={cx('relative overflow-hidden', rounded && 'rounded-image', className)}
      style={{
        background: ph?.startsWith('#')
          ? ph
          : `linear-gradient(140deg, var(--recip-placeholder-${v.placeholder + 1}), var(--recip-placeholder-${((v.placeholder + 1) % 3) + 1}))`,
      }}
    >
      {ph?.startsWith('data:') && !src && <img src={ph} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover blur-md" />}
      {src ? (
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" />
      ) : (
        !ph?.startsWith('data:') && (
          <div className="absolute inset-0 flex items-center justify-center text-accent-strong/60" aria-hidden>
            <Icon size={variant === 'full' ? 64 : 32} strokeWidth={1.5} />
          </div>
        )
      )}
    </div>
  );
}
