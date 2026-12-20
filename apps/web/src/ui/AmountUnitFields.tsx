import { useState } from 'react';
import { units } from '@recip/shared';
import { t } from '../i18n';
import { TextField } from './Field';
import { Select } from './Select';

/** Units offered in the pickers (metric ones; imperial units are converted on import). */
const LISTED = units.filter((u) => u.metric);
const OTHER_UNIT = '__other';

/**
 * Amount and unit side by side, the unit as a list with "Andere Einheit" for free text
 * (decision 229). Used by the ingredient sheet in the editor and "Eintrag bearbeiten" in the
 * shopping list (decision 242). `unit` is a unit id ("g", "EL") or free text ("kleine Dose").
 */
export function AmountUnitFields({
  amount,
  unit,
  onAmount,
  onUnit,
}: {
  amount: string;
  unit: string;
  onAmount: (v: string) => void;
  onUnit: (v: string) => void;
}) {
  const [freeUnit, setFreeUnit] = useState(() => !!unit && !LISTED.some((u) => u.id === unit));
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1 basis-28">
          <TextField label={t.recipes.ingredientAmount} hint={t.recipes.ingredientAmountHint} value={amount} onChange={(e) => onAmount(e.target.value)} />
        </div>
        <div className="min-w-0 flex-1 basis-36">
          <Select
            label={t.recipes.ingredientUnit}
            value={freeUnit ? OTHER_UNIT : unit}
            onChange={(e) => {
              const v = e.target.value;
              setFreeUnit(v === OTHER_UNIT);
              onUnit(v === OTHER_UNIT ? '' : v);
            }}
          >
            <option value="">{t.recipes.ingredientUnitNone}</option>
            {LISTED.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label.one}
              </option>
            ))}
            <option value={OTHER_UNIT}>{t.recipes.ingredientUnitOther}</option>
          </Select>
        </div>
      </div>
      {freeUnit && <TextField label={t.recipes.ingredientUnitFree} value={unit} onChange={(e) => onUnit(e.target.value)} />}
    </>
  );
}
