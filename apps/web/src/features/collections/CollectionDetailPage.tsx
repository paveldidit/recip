import { useMemo, useState } from 'react';
import { FolderOpen, Pencil, Trash2, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { fmt, plural, t } from '../../i18n';
import {
  collectionEmoji,
  collectionColors,
  addToCollection,
  deleteCollection,
  restoreCollection,
  removeFromCollection,
  updateCollection,
  useCollection,
  useCollectionRecipeIds,
} from '../../services/collections';
import { useRecipeViews } from '../../services/recipes';
import { useCuisines } from '../../services/settings';
import { ConfirmDialog, EmptyState, IconButton, Page, PageHeader, toast } from '../../ui';
import { VirtualList } from '../../ui/VirtualList';
import { LIST_ROW_GAP, LIST_ROW_HEIGHT, RecipeRow } from '../recipes/components/RecipeRow';
import { CollectionFormSheet } from './CollectionSheets';

export default function CollectionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const collection = useCollection(id);
  const ids = useCollectionRecipeIds();
  const views = useRecipeViews();
  const cuisines = useCuisines(true);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const members = useMemo(() => {
    const set = new Set(id ? ids?.get(id) : []);
    return (views ?? []).filter((v) => set.has(v.recipe.id)).sort((a, b) => a.recipe.title.localeCompare(b.recipe.title, 'de'));
  }, [views, ids, id]);
  const cuisineLabels = useMemo(() => new Map(cuisines?.map((c) => [c.id, c.label])), [cuisines]);

  if (collection === null) {
    return (
      <Page>
        <PageHeader title={t.collections.title} back="/collections" />
        <EmptyState icon={FolderOpen} title={t.collections.notFound} />
      </Page>
    );
  }
  if (!collection || !id) return <Page><PageHeader title={t.common.loading} back="/collections" /></Page>;

  return (
    <Page>
      <PageHeader
        title={`${collectionEmoji(collection.emoji) ? `${collectionEmoji(collection.emoji)} ` : ''}${collection.name}`}
        subtitle={plural(t.collections.recipeCount, members.length)}
        back="/collections"
        actions={
          <>
            <IconButton icon={Pencil} label={t.collections.rename} onClick={() => setEditing(true)} />
            <IconButton icon={Trash2} label={t.collections.delete} onClick={() => setDeleting(true)} />
          </>
        }
      />
      {members.length === 0 ? (
        <EmptyState icon={FolderOpen} title={t.collections.detailEmpty} text={t.collections.detailEmptyText} />
      ) : (
        <VirtualList
          items={members}
          rowHeight={LIST_ROW_HEIGHT}
          gap={LIST_ROW_GAP}
          getKey={(v) => v.recipe.id}
          renderItem={(v) => (
            <RecipeRow
              view={v}
              cuisineLabel={v.recipe.cuisine ? cuisineLabels.get(v.recipe.cuisine) : undefined}
              trailing={
                <IconButton
                  icon={X}
                  label={t.collections.removeRecipe}
                  className="absolute top-0 right-0 text-muted"
                  onClick={() => {
                    const recipeId = v.recipe.id;
                    void removeFromCollection(id, recipeId);
                    toast(t.collections.removed, { action: { label: t.common.undo, onClick: () => void addToCollection(id, [recipeId]) } });
                  }}
                />
              }
            />
          )}
        />
      )}
      {editing && (
        <CollectionFormSheet
          open
          onClose={() => setEditing(false)}
          initial={collection}
          colors={collectionColors}
          onSubmit={(v) => updateCollection(id, v)}
        />
      )}
      <ConfirmDialog
        open={deleting}
        danger
        title={t.collections.deleteTitle}
        text={fmt(t.collections.deleteText, { name: collection.name })}
        confirmLabel={t.common.delete}
        onClose={() => setDeleting(false)}
        onConfirm={() => {
          void deleteCollection(id).then((entryIds) => {
            toast(t.collections.deleted, {
              durationMs: 8000,
              action: { label: t.common.undo, onClick: () => void restoreCollection(id, entryIds).then(() => navigate(`/collections/${id}`)) },
            });
            navigate('/collections', { replace: true });
          });
        }}
      />
    </Page>
  );
}
