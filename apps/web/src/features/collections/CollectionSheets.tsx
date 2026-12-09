import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { RecipeCollection } from '@recip/shared';
import { plural, t } from '../../i18n';
import { Button, CheckCircle, Sheet, TextField, toast, cx } from '../../ui';
import {
  collectionEmoji,
  parseCollectionEmoji,
  addToCollection,
  collectionBackground,
  createCollection,
  removeFromCollection,
  useCollectionRecipeIds,
  useCollections,
  useRecipeCollectionIds,
} from '../../services/collections';

/** Round colour dot with the emoji of a collection. */
export function CollectionDot({ collection, size = 40 }: { collection: Pick<RecipeCollection, 'emoji' | 'color'>; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-control text-lg text-accent-strong"
      style={{ width: size, height: size, background: collectionBackground(collection.color) }}
    >
      {collectionEmoji(collection.emoji)}
    </span>
  );
}

function NewCollectionInline({ onCreated }: { onCreated: (c: RecipeCollection) => void }) {
  const [name, setName] = useState('');
  const submit = async () => {
    if (!name.trim()) return;
    const c = await createCollection({ name });
    setName('');
    onCreated(c);
  };
  return (
    <form
      className="mt-4 flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex-1">
        <TextField label={t.recipes.collectionsNewName} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </div>
      <Button type="submit" icon={Plus} disabled={!name.trim()} className="min-h-12">
        {t.common.add}
      </Button>
    </form>
  );
}

/** Detail page: checkboxes for all collections of one recipe. Changes apply immediately. */
export function RecipeCollectionsSheet({ open, onClose, recipeId }: { open: boolean; onClose: () => void; recipeId: string }) {
  const collections = useCollections();
  const mine = useRecipeCollectionIds(recipeId) ?? [];
  return (
    <Sheet open={open} onClose={onClose} title={t.recipes.collectionsSheet} footer={<Button block className="mb-1" onClick={onClose}>{t.common.done}</Button>}>
      {collections && collections.length === 0 && <p className="py-2 text-muted">{t.recipes.collectionsEmpty}</p>}
      <ul>
        {collections?.map((c) => {
          const checked = mine.includes(c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                className="flex min-h-14 w-full items-center gap-3 text-left"
                onClick={() => void (checked ? removeFromCollection(c.id, recipeId) : addToCollection(c.id, [recipeId]))}
              >
                <CollectionDot collection={c} />
                <span className="flex-1 font-semibold">{c.name}</span>
                <CheckCircle checked={checked} />
              </button>
            </li>
          );
        })}
      </ul>
      <NewCollectionInline onCreated={(c) => void addToCollection(c.id, [recipeId])} />
    </Sheet>
  );
}

/** List multi-select: tap a collection to add all selected recipes to it. */
export function AddToCollectionSheet({ open, onClose, recipeIds, onDone }: { open: boolean; onClose: () => void; recipeIds: string[]; onDone: () => void }) {
  const collections = useCollections();
  const counts = useCollectionRecipeIds();
  const addAll = async (c: RecipeCollection) => {
    await addToCollection(c.id, recipeIds);
    toast(`${plural(t.collections.added, recipeIds.length)} · ${c.name}`);
    onClose();
    onDone();
  };
  return (
    <Sheet open={open} onClose={onClose} title={t.collections.pickTitle}>
      {collections && collections.length === 0 && <p className="py-2 text-muted">{t.collections.pickEmpty}</p>}
      <ul>
        {collections?.map((c) => (
          <li key={c.id}>
            <button type="button" className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => void addAll(c)}>
              <CollectionDot collection={c} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.name}</span>
                <span className="meta">{plural(t.collections.recipeCount, counts?.get(c.id)?.length ?? 0)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <NewCollectionInline onCreated={(c) => void addAll(c)} />
    </Sheet>
  );
}

/** Create / edit form of a collection (name, emoji, colour). */
export function CollectionFormSheet({
  open,
  onClose,
  initial,
  colors,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Pick<RecipeCollection, 'name' | 'emoji' | 'color'>;
  colors: { id: string }[];
  onSubmit: (v: { name: string; emoji: string; color: string }) => void | Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [emoji, setEmoji] = useState(initial?.emoji ?? '');
  const [color, setColor] = useState(initial?.color ?? colors[0]?.id ?? 'sage');
  const [error, setError] = useState('');
  const [emojiError, setEmojiError] = useState('');
  const submit = async () => {
    if (!name.trim()) {
      setError(t.collections.nameRequired);
      return;
    }
    const symbol = parseCollectionEmoji(emoji);
    if (symbol === undefined) {
      setEmojiError(t.collections.emojiInvalid);
      return;
    }
    await onSubmit({ name, emoji: symbol, color });
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? t.collections.editTitle : t.collections.createTitle}
      footer={
        <Button block className="mb-1" onClick={() => void submit()}>
          {t.common.save}
        </Button>
      }
    >
      <div className="space-y-4 pt-2">
        <div>
          <TextField label={t.collections.name} placeholder={t.collections.namePlaceholder} value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setError(''); }} />
          {error && <p className="mt-1 text-sm text-danger" role="alert">{error}</p>}
        </div>
        <TextField
          label={t.collections.emoji}
          value={emoji}
          onChange={(e) => {
            setEmoji(e.target.value);
            setEmojiError('');
          }}
          aria-invalid={!!emojiError}
          hint={emojiError ? <span className="text-danger" role="alert">{emojiError}</span> : t.collections.emojiHint}
        />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{t.collections.color}</legend>
          <div className="flex gap-3">
            {colors.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={color === c.id}
                aria-label={t.collections.colorLabel[c.id] ?? c.id}
                onClick={() => setColor(c.id)}
                className={cx('flex h-11 w-11 items-center justify-center rounded-full border-2', color === c.id ? 'border-accent' : 'border-transparent')}
              >
                <span className="h-8 w-8 rounded-full" style={{ background: collectionBackground(c.id) }} />
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </Sheet>
  );
}
