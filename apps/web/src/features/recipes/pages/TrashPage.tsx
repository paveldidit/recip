import { useState } from 'react';
import { History, RotateCcw, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fmt, plural, t } from '../../../i18n';
import { purgeRecipe, restoreRecipe, useDeletedRecipes, type DeletedRecipe } from '../../../services/recipes';
import { Button, ConfirmDialog, EmptyState, IconButton, Page, PageHeader, RecipeImage, toast } from '../../../ui';

const T = t.recipes.trash;
const DAY = 86_400_000;

/** "Zuletzt gelöscht": deleted recipes can be restored for 30 days (decision 69). */
export default function TrashPage() {
  const deleted = useDeletedRecipes();
  const navigate = useNavigate();
  const [purging, setPurging] = useState<DeletedRecipe>();

  return (
    <Page>
      <PageHeader title={T.title} back="/more" />
      {deleted && deleted.length === 0 ? (
        <EmptyState icon={History} title={T.empty} text={T.emptyText} />
      ) : (
        <>
          <p className="mb-4 text-muted">{T.intro}</p>
          <ul className="space-y-3">
            {deleted?.map((d) => {
              const days = Math.max(1, Math.ceil((d.expiresAt.getTime() - Date.now()) / DAY));
              return (
                <li key={d.recipe.id} className="rounded-card bg-surface p-3">
                  <div className="flex items-center gap-3">
                    <RecipeImage recipe={d.recipe} className="h-14 w-14 shrink-0 rounded-control" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold break-words">{d.recipe.title}</p>
                      <p className="meta">{plural(T.daysLeft, days)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <IconButton icon={Trash2} label={fmt(T.purgeLabel, { title: d.recipe.title })} variant="secondary" onClick={() => setPurging(d)} />
                    <Button
                      icon={RotateCcw}
                      aria-label={fmt(T.restoreLabel, { title: d.recipe.title })}
                      onClick={() => {
                        void restoreRecipe(d.recipe.id).then(() => {
                          toast(t.recipes.restored);
                          navigate(`/recipes/${d.recipe.id}`);
                        });
                      }}
                    >
                      {T.restore}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <ConfirmDialog
        open={!!purging}
        danger
        title={T.purgeTitle}
        text={fmt(T.purgeText, { title: purging?.recipe.title ?? '' })}
        confirmLabel={T.purge}
        onConfirm={() => {
          if (purging) void purgeRecipe(purging.recipe.id);
        }}
        onClose={() => setPurging(undefined)}
      />
    </Page>
  );
}
