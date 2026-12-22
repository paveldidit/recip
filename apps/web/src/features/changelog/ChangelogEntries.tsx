import { formatChangelogDate } from '../../domain/changelog';
import type { ChangelogEntry } from '../../services/changelog';

/** Entries of "Neu in reciP": date, title, points (decision 268). Shared by the sheet and the page. */
export function ChangelogEntries({ entries }: { entries: readonly ChangelogEntry[] }) {
  return (
    <div className="space-y-5">
      {entries.map((e) => (
        <section key={e.id} aria-labelledby={`changelog-${e.id}`} data-testid="changelog-entry">
          <p className="meta text-sm">{formatChangelogDate(e.date)}</p>
          <h3 id={`changelog-${e.id}`} className="font-semibold break-words hyphens-auto">
            {e.title}
          </h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[0.95rem] leading-relaxed">
            {e.items.map((item) => (
              <li key={item} className="break-words hyphens-auto">
                {item}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

