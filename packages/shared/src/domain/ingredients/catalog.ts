import type { Ingredient, IngredientCustom } from '../../models/ingredient';
import { foldLoose, foldText, normalizeIngredientName, singularCandidates } from './normalize';

export interface CatalogMatch {
  ingredient: Ingredient;
  /**
   * 1 = exact name/synonym, 0.95-0.97 = same after dropping adjectives / plural,
   * 0.8 = trailing phrase ("rote zwiebel" → "zwiebel"), 0.6 = compound tail ("Cherrytomaten"),
   * 0.5 = a leading word of a multi-word name (never for staples).
   */
  score: number;
}

/** Modifiers that flip the meaning (diet): partial matches are refused ("vegane Butter" must not become butter). */
const BLOCKING_MODIFIERS = new Set([
  'vegan', 'vegane', 'veganer', 'veganes', 'veganen', 'pflanzlich', 'pflanzliche', 'pflanzlicher', 'pflanzliches', 'plant-based',
  'dairy-free', 'milchfrei', 'milchfreie', 'fleischlos', 'fleischlose', 'meatless', 'ersatz', 'imitation', 'fake', 'alternative',
  'vegetarisch', 'vegetarische', 'vegetarian', 'veggie', 'soja', 'hafer', 'mandel', 'kokos',
]);

/** Prefixes of compound words that mark a plant-based variant ("Sojamilch", "Haferdrink"). */
const PLANT_PREFIXES = ['soja', 'soy', 'hafer', 'oat', 'mandel', 'almond', 'kokos', 'coco', 'reis', 'cashew', 'vegan', 'erbsen', 'dinkel', 'nuss', 'pflanzen'];

interface Candidate {
  raw: string;
  folded: string;
  loose: string;
}

/**
 * Effective ingredient catalog = base catalog + user additions (custom wins).
 */
export class IngredientCatalog {
  private readonly byId = new Map<string, Ingredient>();
  /** folded raw name/synonym → id */
  private readonly exact = new Map<string, string>();
  /** folded name/synonym without stop words → id (identity keys first, stripped keys never overwrite them) */
  private readonly norm = new Map<string, string>();
  /** singular forms of normalised keys → id (weakest) */
  private readonly loose = new Map<string, string>();
  /** single-word keys by length (desc) for compound-tail matching; never staples */
  private tails: { key: string; id: string }[] = [];
  private candidates = new Map<string, Candidate[]>();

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
      if (prev?.pieceWeightG !== undefined) merged.pieceWeightG = prev.pieceWeightG;
      // "Einkaufen als" (decision 253): false switches a preset off
      const buyAs = c.buyAs === undefined ? prev?.buyAs : c.buyAs || undefined;
      if (buyAs) merged.buyAs = { ...buyAs, ...(buyAs.perPiece ? { perPiece: { ...buyAs.perPiece } } : {}) };
      this.byId.set(c.id, merged);
    }
    this.buildIndex();
  }

  private buildIndex(): void {
    const stripped: [string, string][] = [];
    for (const i of this.byId.values()) {
      const list: Candidate[] = [];
      for (const n of [i.name, ...i.synonyms]) {
        const folded = foldText(n);
        if (!folded) continue;
        list.push({ raw: n, folded, loose: foldLoose(n) });
        if (!this.exact.has(folded)) this.exact.set(folded, i.id);
        const key = normalizeIngredientName(n);
        if (!key) continue;
        if (key === folded) {
          if (!this.norm.has(key)) this.norm.set(key, i.id);
        } else stripped.push([key, i.id]);
      }
      this.candidates.set(i.id, list);
    }
    for (const [key, id] of stripped) if (!this.norm.has(key)) this.norm.set(key, id);
    for (const [key, id] of this.norm) {
      if (key.length < 5) continue;
      for (const cand of singularCandidates(key)) {
        if (cand !== key && !this.norm.has(cand) && !this.loose.has(cand)) this.loose.set(cand, id);
      }
    }
    const seen = new Set<string>();
    for (const [key, id] of this.norm) {
      if (key.length < 5 || key.includes(' ') || key.includes('-') || seen.has(key)) continue;
      if (this.byId.get(id)?.isStaple) continue;
      seen.add(key);
      this.tails.push({ key, id });
    }
    this.tails.sort((a, b) => b.key.length - a.key.length || a.key.localeCompare(b.key));
  }

  get(id: string): Ingredient | undefined {
    return this.byId.get(id);
  }

  all(): Ingredient[] {
    return [...this.byId.values()];
  }

  get size(): number {
    return this.byId.size;
  }

  private lookup(key: string): string | undefined {
    return this.norm.get(key) ?? this.loose.get(key);
  }

  private lookupWithSingular(key: string): string | undefined {
    for (const cand of singularCandidates(key)) {
      const id = this.lookup(cand);
      if (id) return id;
    }
    return undefined;
  }

  private result(id: string, score: number): CatalogMatch {
    return { ingredient: this.byId.get(id)!, score };
  }

  /** Matches a free ingredient name ("kleine Zucchinis") to a catalog entry. */
  match(name: string): CatalogMatch | undefined {
    const plain = name.replace(/\([^)]*\)/g, ' ');
    if (!foldText(plain) || !normalizeIngredientName(name)) return undefined;
    // "Shiitake-Pilze": try the name as written, then with the hyphen as a space and without it,
    // before any partial match ("pilze" alone would be Champignon)
    for (const variant of hyphenVariants(plain)) {
      const hit = this.wholeMatch(variant);
      if (hit) return hit;
    }

    const key = normalizeIngredientName(plain.replace(/(\p{L})-(?=\p{L})/gu, '$1 '));
    const words = key.split(' ');
    if (words.some((w) => BLOCKING_MODIFIERS.has(w))) return undefined;

    // trailing sub-phrases: "rote zwiebel" → "zwiebel", "grobes meersalz" → "meersalz"
    for (let i = 1; i < words.length; i++) {
      const id = this.lookupWithSingular(words.slice(i).join(' '));
      if (id) return this.result(id, 0.8);
    }

    // German compound whose tail is a catalog word: "Cherrytomaten" → "tomaten"
    const last = words[words.length - 1]!;
    const compound = this.compoundTail(last);
    if (compound) return this.result(compound, 0.6);

    // leading words of a multi-word name; staples are never taken from there ("Zucker Schoten")
    for (let i = words.length - 2; i >= 0; i--) {
      const id = this.lookupWithSingular(words[i]!);
      if (id && !this.byId.get(id)?.isStaple) return this.result(id, 0.5);
    }
    return undefined;
  }

  /** Exact, normalised or singular match of the whole name (no partial phrases). */
  private wholeMatch(name: string): CatalogMatch | undefined {
    const rawKey = foldText(name);
    if (!rawKey) return undefined;
    const exactRaw = this.exact.get(rawKey);
    if (exactRaw) return this.result(exactRaw, 1);
    const key = normalizeIngredientName(name);
    if (!key) return undefined;
    const normHit = this.norm.get(key);
    if (normHit) return this.result(normHit, 0.97);
    const singular = this.lookupWithSingular(key);
    if (singular) return this.result(singular, 0.95);
    return undefined;
  }

  private compoundTail(word: string): string | undefined {
    if (word.length < 8) return undefined;
    for (const cand of singularCandidates(word)) {
      for (const t of this.tails) {
        if (t.key.length > cand.length - 3) continue;
        if (!cand.endsWith(t.key)) continue;
        const prefix = cand.slice(0, cand.length - t.key.length);
        const ing = this.byId.get(t.id);
        if (ing && ing.diet !== 'vegan' && PLANT_PREFIXES.some((p) => prefix.startsWith(p))) continue;
        // "Steinpilzpilze", "Portobellopilze": the part before a generic tail is itself an ingredient of the
        // same kind, so it is the more specific one ("Orangensaft" stays juice: different category)
        const head = prefix.length >= 4 ? this.lookupWithSingular(prefix) : undefined;
        const headIng = head ? this.byId.get(head) : undefined;
        if (headIng && ing && headIng.category === ing.category && !headIng.isStaple) return headIng.id;
        return t.id;
      }
    }
    return undefined;
  }

  /**
   * Typo-tolerant match for a single typed name ("zwibel", "Kartofeln"): the catalog name or
   * synonym with the fewest edits, at most 1 edit up to 6 letters and 2 from 7 letters.
   * Ties between two ingredients are left undecided.
   */
  closest(name: string): Ingredient | undefined {
    const q = foldLoose(name);
    if (q.length < 4 || q.includes(' ')) return undefined;
    const max = q.length >= 7 ? 2 : 1;
    let best: { id: string; d: number } | undefined;
    let tie = false;
    for (const [id, list] of this.candidates) {
      for (const c of list) {
        if (c.loose.includes(' ') || Math.abs(c.loose.length - q.length) > max) continue;
        const d = editDistance(q, c.loose, max);
        if (d > max) continue;
        if (!best || d < best.d) {
          best = { id, d };
          tie = false;
        } else if (d === best.d && id !== best.id) tie = true;
      }
    }
    return best && !tie ? this.byId.get(best.id) : undefined;
  }

  /** Search fallback for typos ("zwibel"): every name or synonym within 1 edit (2 from 7 letters). */
  private typoHits(q: string): { i: Ingredient; s: number }[] {
    if (q.length < 4) return [];
    const max = q.length >= 7 ? 2 : 1;
    const hits = new Map<string, number>();
    for (const [id, list] of this.candidates) {
      for (const c of list) {
        // the whole name counts more than one word of a longer name ("zwibel" → Zwiebel before Rote Zwiebel)
        const words = c.loose.split(' ');
        for (const [w, bonus] of [[c.loose, 10], ...words.map((x) => [x, 0] as const)] as const) {
          if (Math.abs(w.length - q.length) > max) continue;
          const d = editDistance(q, w, max);
          if (d <= max) hits.set(id, Math.max(hits.get(id) ?? 0, 10 + bonus - d));
        }
      }
    }
    return [...hits].map(([id, s]) => ({ i: this.byId.get(id)!, s })).filter((x) => !!x.i);
  }

  /** Autocomplete over names + synonyms (umlaut-tolerant, word-start aware, multi-word queries). */
  search(query: string, limit = 10): Ingredient[] {
    // "Shiitake-Pilze" also as "shiitake pilze" and "shiitakepilze"; best score per ingredient
    const best = new Map<string, { i: Ingredient; s: number }>();
    for (const variant of hyphenVariants(query)) {
      for (const hit of this.searchScored(variant)) {
        const prev = best.get(hit.i.id);
        if (!prev || hit.s > prev.s) best.set(hit.i.id, hit);
      }
    }
    const scored = [...best.values()];
    if (scored.length === 0) scored.push(...this.typoHits(foldLoose(query)));
    return scored
      .sort((a, b) => b.s - a.s || a.i.name.localeCompare(b.i.name, 'de'))
      .slice(0, limit)
      .map((x) => x.i);
  }

  private searchScored(query: string): { i: Ingredient; s: number }[] {
    const q = foldText(query);
    const ql = foldLoose(query);
    if (!q) return [];
    const tokens = q.split(' ');
    const tokensLoose = ql.split(' ');
    const scored: { i: Ingredient; s: number }[] = [];
    for (const i of this.byId.values()) {
      let best = 0;
      const list = this.candidates.get(i.id) ?? [];
      list.forEach((c, idx) => {
        const isName = idx === 0;
        let s = 0;
        if (c.folded === q || c.loose === ql) s = isName ? 100 : 90;
        else if (c.folded.startsWith(q) || c.loose.startsWith(ql)) s = isName ? 80 : 70;
        else {
          const words = c.folded.split(' ');
          const wordsLoose = c.loose.split(' ');
          const wordStart = tokens.every((t, k) => words.some((w) => w.startsWith(t)) || wordsLoose.some((w) => w.startsWith(tokensLoose[k] ?? t)));
          if (wordStart) s = isName ? 55 : 50;
          else if (c.folded.includes(q) || c.loose.includes(ql)) s = isName ? 30 : 25;
        }
        if (s > 0) {
          // shorter candidates are closer to what was typed
          s += Math.max(0, 10 - Math.max(0, c.folded.length - q.length)) / 10;
          if (s > best) best = s;
        }
      });
      if (best) scored.push({ i, s: best });
    }
    return scored;
  }
}

/** The name as written, then hyphens between letters as spaces, then joined ("Shiitake-Pilze"). */
export function hyphenVariants(name: string): string[] {
  const out = [name];
  if (/\p{L}-\p{L}/u.test(name)) {
    out.push(name.replace(/(\p{L})-(?=\p{L})/gu, '$1 '), name.replace(/(\p{L})-(?=\p{L})/gu, '$1'));
  }
  return out;
}

/** Edit distance with adjacent swaps (Damerau, optimal string alignment); stops early above `max`. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  const rows: number[][] = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(rows[i - 1]![j]! + 1, row[j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, rows[i - 2]![j - 2]! + 1);
      row.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return rowMin;
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}
