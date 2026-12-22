import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { Store } from '@recip/shared';
import { fmt, plural, t } from '../../i18n';
import { addStore, deleteStore, moveStore, renameStore, restoreStore } from '../../services/stores';
import { Button, ConfirmDialog, IconButton, Sheet, TextField, toast } from '../../ui';

/**
 * "Läden" (decision 244): add, rename, sort and delete the shops of the shopping list.
 * The order here decides between tabs with the same number of open entries (decision 278) and is
 * the order of the chips in "Eintrag bearbeiten".
 */
export function StoresSheet({
  open,
  stores,
  countOf,
  onClose,
}: {
  open: boolean;
  stores: Store[];
  /** Entries (records) in a shop, for the delete question. */
  countOf: (storeId: string) => number;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<Store | null>(null);
  const fail = () => toast(t.shopping.storeFailed, { tone: 'error' });

  const add = () => {
    if (!name.trim()) return;
    setName('');
    addStore(name).catch(fail);
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={t.shopping.storesTitle} toasts>
        <div className="space-y-4 pb-3">
          <p className="meta leading-snug">{t.shopping.storesHint}</p>
          {stores.length === 0 ? (
            <p className="text-sm text-muted">{t.shopping.storesEmpty}</p>
          ) : (
            <ul className="space-y-2" aria-label={t.shopping.tabs}>
              {stores.map((s, i) => (
                <li key={s.id} className="flex flex-wrap items-center gap-1">
                  <StoreName store={s} onFail={fail} />
                  <div className="flex shrink-0 items-center">
                    <IconButton
                      icon={ArrowUp}
                      label={fmt(t.shopping.storeUp, { name: s.name })}
                      disabled={i === 0}
                      onClick={() => moveStore(s.id, -1).catch(fail)}
                    />
                    <IconButton
                      icon={ArrowDown}
                      label={fmt(t.shopping.storeDown, { name: s.name })}
                      disabled={i === stores.length - 1}
                      onClick={() => moveStore(s.id, 1).catch(fail)}
                    />
                    <IconButton icon={Trash2} label={fmt(t.shopping.storeDelete, { name: s.name })} className="text-danger" onClick={() => setConfirm(s)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <div className="min-w-0 flex-1 basis-48">
              <TextField
                label={t.shopping.storeNew}
                placeholder={t.shopping.storeNewPlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoCapitalize="sentences"
                enterKeyHint="done"
              />
            </div>
            <Button type="submit" icon={Plus} size="md" disabled={!name.trim()} className="min-h-12">
              {t.shopping.storeAdd}
            </Button>
          </form>
        </div>
      </Sheet>
      <ConfirmDialog
        open={!!confirm}
        title={fmt(t.shopping.storeDeleteTitle, { name: confirm?.name ?? '' })}
        text={confirm && countOf(confirm.id) > 0 ? plural(t.shopping.storeDeleteText, countOf(confirm.id)) : t.shopping.storeDeleteTextEmpty}
        confirmLabel={t.common.delete}
        danger
        onConfirm={() => {
          const s = confirm;
          if (!s) return;
          deleteStore(s.id)
            .then((d) =>
              toast(fmt(t.shopping.storeDeleted, { name: s.name }), {
                durationMs: 6000,
                action: { label: t.common.undo, onClick: () => void restoreStore(d).catch(fail) },
              }),
            )
            .catch(fail);
        }}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}

/** Name field of one shop; saved when the field is left or Enter is pressed. */
function StoreName({ store, onFail }: { store: Store; onFail: () => void }) {
  const [value, setValue] = useState(store.name);
  // a rename on the other phone arrives through the sync
  useEffect(() => setValue(store.name), [store.name]);
  const save = () => {
    if (!value.trim()) {
      setValue(store.name);
      return;
    }
    if (value.trim() !== store.name) renameStore(store.id, value).catch(onFail);
  };
  return (
    <div className="min-w-0 flex-1 basis-40">
      <TextField
        aria-label={t.shopping.storeName}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        autoCapitalize="sentences"
        enterKeyHint="done"
      />
    </div>
  );
}
