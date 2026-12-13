import { UserRound } from 'lucide-react';
import { useProfileImage } from '../services/profile-images';
import { cx } from './cx';

/**
 * Round profile picture (only on this phone, decision 172) or the user symbol when there is none.
 * With `label` it is an image for screen readers; without it is decoration (the name stands next to it).
 */
export function Avatar({ profileId, size = 40, label, className }: { profileId: string | undefined; size?: number; label?: string; className?: string }) {
  const url = useProfileImage(profileId);
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span
      {...a11y}
      data-testid="avatar"
      data-has-image={url ? 'true' : 'false'}
      className={cx('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-accent-strong', className)}
      style={{ width: size, height: size }}
    >
      {url ? <img src={url} alt="" className="h-full w-full object-cover" draggable={false} /> : <UserRound size={Math.round(size * 0.58)} aria-hidden />}
    </span>
  );
}
