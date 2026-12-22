import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { ShoppingRow, Store } from '@recip/shared';
import { fmt, t } from '../../i18n';
import { moveShoppingItems, updateShoppingRow } from '../../services/shopping';
import { AmountUnitFields, Button, Chip, Sheet, TextField, toast } from '../../ui';
import { fieldsToChanges, productRowChanges, rowToFields, type ShoppingItemFields } from './lib/item-form';

/**
 * "Eintrag bearbeiten" after a long press on a row (decision 242): amount, unit, name and
 * "Löschen". A combined row becomes one record when it is saved.
 */
export function ShoppingItemSheet({
  row,
  stores,
  onDelete,
  onClose,
}: {
  row: ShoppingRow;
  /** Shops for the chips (decision 244); without shops there are no chips. */
  stores: Store[];
  onDelete: () => void;
  onClose: () => void;
}) {
  const [f, setF] = useState<ShoppingItemFields>(() => rowToFields(row));
  // a shop that no longer exists counts as "Ohne Laden"
  const initialStore = stores.some((s) => s.id === row.storeId) ? row.storeId : undefined;
  const [storeId, setStoreId] = useState<string | undefined>(initialStore);
  const [error, setError] = useState<'name' | 'amount' | null>(null);
  const set = <K extends keyof ShoppingItemFields>(k: K, v: ShoppingItemFields[K]) => {
    setF((cur) => ({ ...cur, [k]: v }));
    setError(null);
  };

  const apply = () => {
    const r = fieldsToChanges(f);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onClose();
    const failed = () => toast(t.shopping.editFailed, { tone: 'error' });
    if (row.buyAs) {
      // a product row ("2 Zitronen" for juice and zest, decision 253): only a new shop keeps the records
      const p = productRowChanges(row, r.changes);
      if (p.move) {
        if (stores.length && storeId !== initialStore) moveShoppingItems(row.itemIds, storeId).catch(failed);
        return;
      }
      updateShoppingRow(row.itemIds, stores.length ? { ...p.changes, storeId } : p.changes).catch(failed);
      return;
    }
    updateShoppingRow(row.itemIds, stores.length ? { ...r.changes, storeId } : r.changes).catch(failed);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={t.shopping.editTitle}
      footer={
        <div className="flex flex-wrap gap-2 pb-3">
          <Button size="md" className="min-w-0 flex-1 basis-40" onClick={apply}>
            {t.shopping.editApply}
          </Button>
          <Button size="md" variant="danger" icon={Trash2} className="min-w-0 flex-1 basis-32" onClick={onDelete}>
            {t.common.delete}
          </Button>
        </div>
      }
    >
      <form
        className="space-y-4 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <AmountUnitFields amount={f.amount} unit={f.unit} onAmount={(v) => set('amount', v)} onUnit={(v) => set('unit', v)} />
        {error === 'amount' && (
          <p className="text-sm font-semibold text-danger" role="alert">
            {t.shopping.editAmountInvalid}
          </p>
        )}
        <div>
          <TextField
            label={t.shopping.editName}
            hint={t.shopping.editNameHint}
            value={f.name}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={error === 'name'}
            autoCapitalize="sentences"
            enterKeyHint="done"
          />
          {error === 'name' && (
            <p className="mt-1 text-sm font-semibold text-danger" role="alert">
              {t.shopping.editNameMissing}
            </p>
          )}
        </div>
        {stores.length > 0 && (
          <fieldset>
            <legend className="mb-2 block text-sm leading-snug font-semibold">{t.shopping.editStore}</legend>
            <div className="flex flex-wrap gap-2">
              {stores.map((s) => (
                <Chip key={s.id} active={storeId === s.id} onClick={() => setStoreId(s.id)}>
                  {s.name}
                </Chip>
              ))}
              <Chip active={storeId === undefined} onClick={() => setStoreId(undefined)}>
                {t.shopping.tabNone}
              </Chip>
            </div>
          </fieldset>
        )}
        {row.itemIds.length > 1 && <p className="meta">{fmt(t.shopping.editCombined, { n: row.itemIds.length })}</p>}
        {/* Enter in a field saves */}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
