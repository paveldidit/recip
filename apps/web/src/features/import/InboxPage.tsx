import { useState } from 'react';
import { CheckCheck, Inbox, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { Recipe } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { acceptCleanInboxRecipes, discardInboxRecipe, unknownIngredientCount, useInboxRecipes } from '../../services/import';
import { summarizeJobs, useImportJobs } from '../../services/import-queue';
import { restoreRecipe } from '../../services/recipes';
import { Badge, Button, ConfirmDialog, EmptyState, IconButton, Page, PageHeader, RecipeImage, toast } from '../../ui';
import { isQueueActive, queueProgress } from './lib/queue-text';

function issueLabels(r: Recipe): string[] {
  const labels = t.import.inbox.issues;
  return (r.issues ?? []).map((issue) => {
    if (issue === 'unmatched-ingredients') return plural(labels['unmatched-ingredients'], unknownIngredientCount(r));
    return (labels as Record<string, unknown>)[issue] as string | undefined;
  }).filter((x): x is string => typeof x === 'string');
}

function sourceOf(r: Recipe): string | undefined {
  if (r.sourceName) return r.sourceName;
  if (!r.sourceUrl) return undefined;
  try {
    return new URL(r.sourceUrl).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

export default function InboxPage() {
  const recipes = useInboxRecipes();
  const jobs = useImportJobs() ?? [];
  const navigate = useNavigate();
  const [toDelete, setToDelete] = useState<Recipe>();
  const cleanCount = recipes?.filter((r) => !(r.issues && r.issues.length)).length ?? 0;
  const s = summarizeJobs(jobs);
  const progress = queueProgress(s);

  async function acceptClean() {
    const n = await acceptCleanInboxRecipes();
    toast(n ? plural(t.import.inbox.accepted, n) : t.import.inbox.nothingToAccept);
  }

  return (
    <Page>
      <PageHeader title={t.import.inbox.title} subtitle={t.import.inbox.subtitle} back="/import" />

      {isQueueActive(s) && (
        <Link to="/import/bulk" className="mb-3 block rounded-control bg-accent-soft px-4 py-3 text-[0.95rem] font-semibold text-accent-strong">
          {t.import.inbox.queueRunning}
          {progress && ` ${progress}`}
        </Link>
      )}

      {recipes && recipes.length === 0 && (
        <EmptyState
          icon={Inbox}
          title={t.import.inbox.emptyTitle}
          text={t.import.inbox.emptyText}
          action={
            <Button onClick={() => navigate('/import')}>{t.import.inbox.emptyAction}</Button>
          }
        />
      )}

      {recipes && recipes.length > 0 && (
        <>
          <Button block icon={CheckCheck} disabled={cleanCount === 0} onClick={() => void acceptClean()}>
            {t.import.inbox.acceptClean}
            {cleanCount > 0 ? ` (${cleanCount})` : ''}
          </Button>
          <ul className="mt-4 divide-y divide-divider">
            {recipes.map((r) => {
              const issues = issueLabels(r);
              const source = sourceOf(r);
              return (
                <li key={r.id} className="flex items-center gap-2 py-3">
                  <Link to={`/recipes/${r.id}/edit?review=1`} className="flex min-w-0 flex-1 items-center gap-3">
                    <RecipeImage recipe={r} className="h-16 w-16 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block font-bold">{r.title || t.import.untitledOcr}</span>
                      {source && <span className="meta block truncate">{fmt(t.import.inbox.from, { source })}</span>}
                      {issues.length > 0 && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {issues.map((label) => (
                            <Badge key={label} tone="warning">
                              {label}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </span>
                  </Link>
                  <IconButton icon={Trash2} label={t.import.inbox.delete} onClick={() => setToDelete(r)} />
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={t.import.inbox.deleteTitle}
        text={toDelete ? fmt(t.import.inbox.deleteText, { title: toDelete.title }) : undefined}
        confirmLabel={t.common.delete}
        danger
        onConfirm={() => {
          if (!toDelete) return;
          const id = toDelete.id;
          void discardInboxRecipe(id).then(() => toast(t.import.inbox.deleted, { durationMs: 8000, action: { label: t.common.undo, onClick: () => void restoreRecipe(id) } }));
        }}
        onClose={() => setToDelete(undefined)}
      />
    </Page>
  );
}
