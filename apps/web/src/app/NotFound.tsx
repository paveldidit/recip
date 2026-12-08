import { MapPinOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { t } from '../i18n';
import { EmptyState, Page } from '../ui';

export function NotFound() {
  return (
    <Page>
      <EmptyState
        icon={MapPinOff}
        title={t.common.notFound}
        action={
          <Link to="/" className="font-semibold text-accent underline">
            {t.common.toHome}
          </Link>
        }
      />
    </Page>
  );
}
