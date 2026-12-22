import { useMemo, useState } from 'react';
import {
  buyAsFromForm,
  diets,
  findUnit,
  formatAmount,
  getUnit,
  ingredientCategories,
  parseNumber,
  sameBuyAs,
  type Diet,
  type Ingredient,
} from '@recip/shared';
import { t } from '../i18n';
import { updateIngredient, useCatalog } from '../services/catalog';
import { AmountUnitFields } from './AmountUnitFields';
import { Chip } from './Chip';
import { reclassifyDiets } from '../services/recipes';
import { Button } from './Button';
import { TextField, Toggle } from './Field';
import { Select } from './Select';
import { Sheet } from './Sheet';
import { toast } from './Toast';

const T = t.settings.catalog;

/**
 * Edit sheet for one catalog ingredient: name, synonyms, category, diet, staple, "Einkaufen als"
 * (decision 253).
 * Used in Settings → Zutatenkatalog and after assigning an ingredient in the recipe editor (decision 202).
 */
export function CatalogIngredientSheet({ ingredient, onClose }: { ingredient: Ingredient; onClose: () => void }) {
  const [name, setName] = useState(ingredient.name);
  const [synonyms, setSynonyms] = useState(ingredient.synonyms.join(', '));
  const [category, setCategory] = useState(ingredient.category);
  const [diet, setDiet] = useState<Diet>(ingredient.diet);
  const [staple, setStaple] = useState(ingredient.isStaple);
  // "Einkaufen als" (decision 253)
  const catalog = useCatalog();
  const [target, setTarget] = useState<string | undefined>(ingredient.buyAs?.id);
  const [perAmount, setPerAmount] = useState(() => (ingredient.buyAs?.perPiece ? formatAmount(ingredient.buyAs.perPiece.amount, ingredient.buyAs.perPiece.unit) : ''));
  const [perUnit, setPerUnit] = useState(ingredient.buyAs?.perPiece?.unit ?? '');
  const [organic, setOrganic] = useState(!!ingredient.buyAs?.organic);
  const [query, setQuery] = useState('');
  const [amountError, setAmountError] = useState(false);
  // products: not the ingredient itself and none that is bought as something else (no chains)
  const results = useMemo(
    () => (catalog && query.trim() ? catalog.search(query, 8).filter((i) => i.id !== ingredient.id && !i.buyAs).slice(0, 5) : []),
    [catalog, query, ingredient.id],
  );
  const targetName = target ? (catalog?.get(target)?.name ?? target) : undefined;

  async function save() {
    const amountText = perAmount.trim();
    const amount = amountText ? parseNumber(amountText) : undefined;
    if (target && amountText && (amount === undefined || amount <= 0)) {
      setAmountError(true);
      return;
    }
    const free = perUnit.trim();
    const unit = free ? (getUnit(free)?.id ?? findUnit(free)?.id ?? free) : undefined;
    const list = [...new Set(synonyms.split(',').map((s) => s.trim()).filter(Boolean))];
    const changes: Parameters<typeof updateIngredient>[1] = {};
    if (name.trim() && name.trim() !== ingredient.name) changes.name = name.trim();
    if (list.join('|') !== ingredient.synonyms.join('|')) {
      // The effective list already contains learned synonyms → store it as the full list.
      changes.synonyms = list;
      changes.addSynonyms = [];
    }
    if (category !== ingredient.category) changes.category = category;
    if (diet !== ingredient.diet) changes.diet = diet;
    if (staple !== ingredient.isStaple) changes.isStaple = staple;
    const buyAs = buyAsFromForm(ingredient.id, ingredient.buyAs, { ...(target ? { targetId: target } : {}), ...(amount !== undefined ? { amount } : {}), ...(unit ? { unit } : {}), organic });
    // false = "Wie im Rezept", also switches a preset of the base catalog off
    if (!sameBuyAs(buyAs, ingredient.buyAs)) changes.buyAs = buyAs;
    if (Object.keys(changes).length) {
      await updateIngredient(ingredient.id, changes);
      void reclassifyDiets(); // the diet of recipes with this ingredient may change (decision 81)
    }
    toast(T.saved);
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={T.edit}
      footer={
        <Button block onClick={() => void save()}>
          {t.common.save}
        </Button>
      }
    >
      <div className="space-y-4 pb-2">
        <TextField label={T.name} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label={T.synonyms} hint={T.synonymsHint} value={synonyms} onChange={(e) => setSynonyms(e.target.value)} />
        <Select label={T.category} value={category} onChange={(e) => setCategory(e.target.value)}>
          {ingredientCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
        <Select label={T.diet} value={diet} onChange={(e) => setDiet(e.target.value as Diet)}>
          {diets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </Select>
        <Toggle checked={staple} onChange={setStaple} label={T.staple} description={T.stapleHint} />
        <fieldset>
          <legend className="block text-sm leading-snug font-semibold">{T.buyAs}</legend>
          <p className="meta mb-2">{T.buyAsHint}</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={!target} onClick={() => setTarget(undefined)}>
              {T.buyAsNone}
            </Chip>
            {target && <Chip active>{targetName}</Chip>}
            {results
              .filter((i) => i.id !== target)
              .map((i) => (
                <Chip
                  key={i.id}
                  onClick={() => {
                    setTarget(i.id);
                    setQuery('');
                  }}
                >
                  {i.name}
                </Chip>
              ))}
          </div>
          <div className="mt-3">
            <TextField label={T.buyAsSearch} value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="search" />
          </div>
        </fieldset>
        {target && (
          <>
            <fieldset>
              <legend className="block text-sm leading-snug font-semibold">{T.buyAsPerPiece}</legend>
              <p className="meta mb-2">{T.buyAsPerPieceHint}</p>
              <AmountUnitFields
                amount={perAmount}
                unit={perUnit}
                onAmount={(v) => {
                  setPerAmount(v);
                  setAmountError(false);
                }}
                onUnit={setPerUnit}
              />
              {amountError && (
                <p className="mt-1 text-sm font-semibold text-danger" role="alert">
                  {T.buyAsAmountInvalid}
                </p>
              )}
            </fieldset>
            <Toggle checked={organic} onChange={setOrganic} label={T.buyAsOrganic} description={T.buyAsOrganicHint} />
          </>
        )}
      </div>
    </Sheet>
  );
}
