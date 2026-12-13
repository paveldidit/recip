import { useState } from 'react';
import { diets, ingredientCategories, type Diet, type Ingredient } from '@recip/shared';
import { t } from '../i18n';
import { updateIngredient } from '../services/catalog';
import { reclassifyDiets } from '../services/recipes';
import { Button } from './Button';
import { TextField, Toggle } from './Field';
import { Select } from './Select';
import { Sheet } from './Sheet';
import { toast } from './Toast';

const T = t.settings.catalog;

/**
 * Edit sheet for one catalog ingredient: name, synonyms, category, diet, staple.
 * Used in Settings → Zutatenkatalog and after assigning an ingredient in the recipe editor (decision 202).
 */
export function CatalogIngredientSheet({ ingredient, onClose }: { ingredient: Ingredient; onClose: () => void }) {
  const [name, setName] = useState(ingredient.name);
  const [synonyms, setSynonyms] = useState(ingredient.synonyms.join(', '));
  const [category, setCategory] = useState(ingredient.category);
  const [diet, setDiet] = useState<Diet>(ingredient.diet);
  const [staple, setStaple] = useState(ingredient.isStaple);

  async function save() {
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
      </div>
    </Sheet>
  );
}
