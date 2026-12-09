import { useMemo, useState } from 'react';
import { FolderHeart, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fmt, plural, t } from '../../i18n';
import { collectionBackground, collectionEmoji, collectionColors, createCollection, useCollectionRecipeIds, useCollections } from '../../services/collections';
import { useRecipeViews } from '../../services/recipes';
import { Button, EmptyState, IconButton, Page, PageHeader, RecipeImage } from '../../ui';
import { CollectionFormSheet } from './CollectionSheets';

export default function CollectionsPage() {
  const collections = useCollections();
  const ids = useCollectionRecipeIds();
  const views = useRecipeViews();
  const [creating, setCreating] = useState(false);
  const recipeById = useMemo(() => new Map(views?.map((v) => [v.recipe.id, v.recipe])), [views]);

  return (
    <Page>
      <PageHeader title={t.collections.title} back="/more" actions={<IconButton icon={Plus} label={t.collections.create} variant="primary" onClick={() => setCreating(true)} />} />
      {collections && collections.length === 0 ? (
        <EmptyState
          icon={FolderHeart}
          title={t.collections.empty}
          text={t.collections.emptyText}
          action={
            <Button icon={Plus} onClick={() => setCreating(true)}>
              {t.collections.create}
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {collections?.map((c) => {
            const members = ids?.get(c.id) ?? [];
            const cover = members.map((id) => recipeById.get(id)).find((r) => r?.image || r?.imageThumb);
            return (
              <li key={c.id}>
                <Link to={`/collections/${c.id}`} aria-label={fmt(t.collections.open, { name: c.name })} className="block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-card" style={{ background: collectionBackground(c.color) }}>
                    {cover && <RecipeImage recipe={cover} rounded={false} className="absolute inset-0 h-full w-full" />}
                    {collectionEmoji(c.emoji) && (
                      <span aria-hidden className="absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-full bg-bg/85 text-lg">
                        {collectionEmoji(c.emoji)}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate font-bold">{c.name}</p>
                  <p className="meta">{plural(t.collections.recipeCount, members.length)}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {creating && (
        <CollectionFormSheet open onClose={() => setCreating(false)} colors={collectionColors} onSubmit={async (v) => void (await createCollection({ name: v.name, emoji: v.emoji, color: v.color }))} />
      )}
    </Page>
  );
}
