import { t } from '../../i18n';
import { Page, PageHeader } from '../../ui';
import { ChangelogEntries } from './ChangelogEntries';

/** "Neu in reciP": every change, newest first (decision 268). Reached from the app version on "Einstellungen". */
export default function ChangelogPage() {
  return (
    <Page>
      <PageHeader title={t.changelog.title} back />
      <p className="mb-5 text-muted">{t.changelog.intro}</p>
      <ChangelogEntries entries={t.changelog.entries} />
    </Page>
  );
}
