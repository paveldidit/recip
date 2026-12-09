/**
 * Generic plug-in registry. Used for extractors, filters, sorts, classifiers,
 * import providers, sync collections and feature modules.
 * Adding something new = one `register()` call in the matching index file.
 */
export interface Registrable {
  id: string;
  /** Lower comes first. Defaults to registration order. */
  order?: number;
}

export class Registry<T extends Registrable> {
  private readonly items = new Map<string, T>();
  private seq = 0;
  private readonly seqOf = new Map<string, number>();

  constructor(readonly name: string) {}

  register(item: T): this {
    if (this.items.has(item.id)) {
      throw new Error(`${this.name}: duplicate id "${item.id}"`);
    }
    this.items.set(item.id, item);
    this.seqOf.set(item.id, this.seq++);
    return this;
  }

  registerAll(items: readonly T[]): this {
    items.forEach((i) => this.register(i));
    return this;
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  require(id: string): T {
    const item = this.items.get(id);
    if (!item) throw new Error(`${this.name}: unknown id "${id}"`);
    return item;
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  /** All items sorted by `order` (then registration order). */
  list(): T[] {
    return [...this.items.values()].sort(
      (a, b) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) ||
        (this.seqOf.get(a.id) ?? 0) - (this.seqOf.get(b.id) ?? 0),
    );
  }
}
