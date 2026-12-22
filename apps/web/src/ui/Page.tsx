import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { t } from '../i18n';
import { IconButton } from './Button';
import { cx } from './cx';

/** Standard page container: safe areas + space for the floating nav. */
export function Page({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <main className={cx('safe-top mx-auto min-h-dvh w-full max-w-2xl pb-28', padded && 'px-5', className)}>{children}</main>;
}

export interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: boolean | string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, back, actions }: PageHeaderProps) {
  const navigate = useNavigate();
  return (
    <header className="flex items-start gap-2 pt-5 pb-4">
      {back && (
        // as tall as one title line (at least the 44 px button): the button sits on the middle of the first line
        <div className="page-title -ml-1 flex h-[1lh] min-h-[44px] shrink-0 items-center">
          <IconButton
            icon={ArrowLeft}
            label={t.common.back}
            variant="secondary"
            onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
          />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <h1 className={cx('page-title hyphens-auto break-words', back && 'pt-[max(0px,calc((44px-1lh)/2))]')}>{title}</h1>
        {subtitle && <p className="meta mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}

export function Section({ title, action, children, className, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx('py-3', className)}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="section-title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
