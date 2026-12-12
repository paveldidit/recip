import { useMemo, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { diets, ingredientCategories, type Diet, type Ingredient } from '@recip/shared';
import { fmt, plural, t } from '../../../i18n';
import { Badge, Button, Chip, SearchField, Section, Sheet, TextField, Toggle, toast } from '../../../ui';
import { createIngredient, getCatalog, updateIngredient, useCatalog } from '../../../services/catalog';
import { reclassifyDiets } from '../../../services/recipes';

const T = t.settings.catalog;
const categoryLabel = (id: string) => ingredientCategories.find((c) => c.id === id)?.label ?? id;

const selectCls = 'min-h-12 w-full rounded-control bg-surface px-4 text-base text-text outline-none focus:ring-2 focus:ring-accent';

function IngredientEditor({ ingredient, onClose }: { ingredient: Ingredient; onClose: () => void }) {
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
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">{T.category}</span>
          <select className={selectCls} value={category} onChange={(e) => setCategory(e.target.value)}>
            {ingredientCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">{T.diet}</span>
          <select className={selectCls} value={diet} onChange={(e) => setDiet(e.target.value as Diet)}>
            {diets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <Toggle checked={staple} onChange={setStaple} label={T.staple} description={T.stapleHint} />
      </div>
    </Sheet>
  );
}

export default function CatalogSection() {
  const catalog = useCatalog();
  const [query, setQuery] = useState('');
  /** Category shown while there is no search (the page looked empty with only a search field). */
  const [category, setCategory] = useState<string>();
  const byCategory = useMemo(() => {
    const m = new Map<string, Ingredient[]>();
    for (const i of catalog?.all() ?? []) m.set(i.category, [...(m.get(i.category) ?? []), i]);
    return m;
  }, [catalog]);
  const [editing, setEditing] = useState<Ingredient>();
  const results = useMemo(() => (catalog && query.trim() ? catalog.search(query, 30) : []), [catalog, query]);
  const exact = results.some((r) => r.name.toLowerCase() === query.trim().toLowerCase());

  async function create() {
    const id = await createIngredient({ name: query.trim(), category: 'other', diet: 'vegan', isStaple: false });
    void reclassifyDiets();
    const found = (await getCatalog()).get(id);
    if (found) setEditing(found);
  }

  return (
    <>
      <Section>
        <p className="text-muted">{T.intro}</p>
        {catalog && <p className="meta mt-2">{plural(T.count, catalog.all().length)}</p>}
      </Section>
      <Section>
        <SearchField value={query} onChange={setQuery} placeholder={T.search} />
        {!query.trim() && !category && (
          <>
            <p className="meta mt-4 mb-2">{T.browse}</p>
            <div className="flex flex-wrap gap-2">
              {ingredientCategories
                .filter((c) => byCategory.has(c.id))
                .map((c) => (
                  <Chip key={c.id} onClick={() => setCategory(c.id)}>
                    {fmt(T.categoryCount, { label: c.label, n: byCategory.get(c.id)!.length })}
                  </Chip>
                ))}
            </div>
          </>
        )}
        {!query.trim() && category && (
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => setCategory(undefined)}>
            {T.backToCategories}
          </Button>
        )}
        <ul className="mt-3 divide-y divide-divider">
          {(query.trim() ? results : category ? [...(byCategory.get(category) ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')) : []).map((i) => (
            <li key={i.id}>
              <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setEditing(i)}>
                <span className="flex-1">
                  <span className="block font-semibold">{i.name}</span>
                  <span className="meta block">
                    {categoryLabel(i.category)} · {t.diet[i.diet]}
                  </span>
                </span>
                {i.isStaple && <Badge tone="neutral">{T.staple}</Badge>}
                <ChevronRight size={20} className="text-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {query.trim() && results.length === 0 && <p className="mt-3 text-muted">{T.noResults}</p>}
        {query.trim() && !exact && (
          <Button variant="secondary" icon={Plus} className="mt-3" onClick={() => void create()}>
            {fmt(T.create, { name: query.trim() })}
          </Button>
        )}
      </Section>
      {editing && <IngredientEditor key={editing.id} ingredient={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
