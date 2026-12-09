import { Construction } from 'lucide-react';
import { EmptyState, Page, PageHeader } from '../ui';

/** Temporary page used while a feature is being built. */
export function Placeholder({ title }: { title: string }) {
  return (
    <Page>
      <PageHeader title={title} />
      <EmptyState icon={Construction} title={title} text="Dieser Bereich wird gerade gebaut." />
    </Page>
  );
}
