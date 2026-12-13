import { useMemo, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { ingredientCategories, type Ingredient } from '@recip/shared';
import { fmt, plural, t } from '../../../i18n';
import { Badge, Button, CatalogIngredientSheet, Chip, SearchField, Section } from '../../../ui';
import { createIngredient, getCatalog, useCatalog } from '../../../services/catalog';
import { reclassifyDiets } from '../../../services/recipes';

const T = t.settings.catalog;
const categoryLabel = (id: string) => ingredientCategories.find((c) => c.id === id)?.label ?? id;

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
      {editing && <CatalogIngredientSheet key={editing.id} ingredient={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
