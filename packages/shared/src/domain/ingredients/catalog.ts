import type { Ingredient, IngredientCustom } from '../../models/ingredient';
import { foldText, normalizeIngredientName, singularCandidates } from './normalize';

export interface CatalogMatch {
  ingredient: Ingredient;
  /** 1 = exact name/synonym, <1 fuzzy/partial. */
  score: number;
}

/**
 * Effective ingredient catalog = base catalog + user additions (custom wins).
 */
export class IngredientCatalog {
  private readonly byId = new Map<string, Ingredient>();
  private readonly index = new Map<string, string>(); // folded name → id

  constructor(base: readonly Ingredient[], custom: readonly IngredientCustom[] = []) {
    for (const i of base) this.byId.set(i.id, { ...i, synonyms: [...i.synonyms] });
    for (const c of custom) {
      if (c.deleted) continue;
      const prev = this.byId.get(c.id);
      const merged: Ingredient = {
        id: c.id,
        name: c.name ?? prev?.name ?? c.id,
        synonyms: [...(c.synonyms ?? prev?.synonyms ?? []), ...(c.addSynonyms ?? [])],
        category: c.category ?? prev?.category ?? 'other',
        diet: c.diet ?? prev?.diet ?? 'vegan',
        isStaple: c.isStaple ?? prev?.isStaple ?? false,
      };
      const density = c.densityGPerMl ?? prev?.densityGPerMl;
      if (density !== undefined) merged.densityGPerMl = density;
      this.byId.set(c.id, merged);
    }
    for (const i of this.byId.values()) {
      for (const n of [i.name, ...i.synonyms]) {
        const key = normalizeIngredientName(n) || foldText(n);
        if (key && !this.index.has(key)) this.index.set(key, i.id);
      }
    }
  }

  get(id: string): Ingredient | undefined {
    return this.byId.get(id);
  }

  all(): Ingredient[] {
    return [...this.byId.values()];
  }

  /** Matches a free ingredient name ("kleine Zucchinis") to a catalog entry. */
  match(name: string): CatalogMatch | undefined {
    const key = normalizeIngredientName(name);
    if (!key) return undefined;
    const exact = this.index.get(key);
    if (exact) return { ingredient: this.byId.get(exact)!, score: 1 };
    const words = key.split(' ');
    // try singular forms of the last word / whole phrase
    for (const cand of singularCandidates(key)) {
      const id = this.index.get(cand);
      if (id) return { ingredient: this.byId.get(id)!, score: 0.95 };
    }
    // try trailing sub-phrases ("rote zwiebel" → "zwiebel") and each word
    for (let i = 1; i < words.length; i++) {
      const sub = words.slice(i).join(' ');
      for (const cand of singularCandidates(sub)) {
        const id = this.index.get(cand);
        if (id) return { ingredient: this.byId.get(id)!, score: 0.8 };
      }
    }
    for (let i = words.length - 1; i >= 0; i--) {
      for (const cand of singularCandidates(words[i]!)) {
        const id = this.index.get(cand);
        if (id) return { ingredient: this.byId.get(id)!, score: 0.7 };
      }
    }
    return undefined;
  }

  /** Autocomplete over names + synonyms. */
  search(query: string, limit = 10): Ingredient[] {
    const q = foldText(query);
    if (!q) return [];
    const scored: { i: Ingredient; s: number }[] = [];
    for (const i of this.byId.values()) {
      let best = 0;
      for (const n of [i.name, ...i.synonyms]) {
        const f = foldText(n);
        if (f === q) best = Math.max(best, 3);
        else if (f.startsWith(q)) best = Math.max(best, 2);
        else if (f.includes(q)) best = Math.max(best, 1);
      }
      if (best) scored.push({ i, s: best + (foldText(i.name).startsWith(q) ? 0.5 : 0) });
    }
    return scored
      .sort((a, b) => b.s - a.s || a.i.name.localeCompare(b.i.name, 'de'))
      .slice(0, limit)
      .map((x) => x.i);
  }
}
