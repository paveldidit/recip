import { ChevronDown } from 'lucide-react';
import { t } from '../../i18n';
import { Page, PageHeader } from '../../ui';

/** Help page (U46): one collapsible block per topic, text only. */
export default function HelpPage() {
  return (
    <Page>
      <PageHeader title={t.help.title} back="/more" />
      <p className="mb-4 text-muted">{t.help.intro}</p>
      <div className="space-y-2">
        {t.help.topics.map((topic) => (
          <details key={topic.id} id={`help-${topic.id}`} className="group rounded-card bg-surface px-4">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
              {topic.title}
              <ChevronDown size={20} aria-hidden className="shrink-0 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 pb-4 text-[0.95rem] leading-relaxed">
              {topic.text.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </details>
        ))}
      </div>
    </Page>
  );
}
