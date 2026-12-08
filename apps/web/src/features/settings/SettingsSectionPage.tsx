import { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { NotFound } from '../../app/NotFound';
import { Page, PageHeader } from '../../ui';
import { allSettingsSections } from './all-sections';

export default function SettingsSectionPage() {
  const { section } = useParams();
  const def = allSettingsSections().find((s) => s.id === section);
  if (!def) return <NotFound />;
  const C = def.component;
  return (
    <Page>
      <PageHeader title={def.title} back="/settings" />
      <Suspense fallback={<div className="min-h-40" aria-busy="true" />}>
        <C />
      </Suspense>
    </Page>
  );
}
