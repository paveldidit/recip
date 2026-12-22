import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ShoppingRow } from '@recip/shared';
import { ShoppingItemSheet } from './ShoppingItemSheet';
import { rowRecipeLinks } from './lib/item-form';
import type { RecipeRef } from '../../services/shopping';

/** Recipes of an entry in "Eintrag bearbeiten" (decision 257). */

beforeAll(() => {
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});

afterEach(() => cleanup());

const row = (recipeIds: string[]): ShoppingRow => ({ key: 'k', text: 'Zwiebeln', amount: 2, itemIds: ['i1'], recipeIds, checked: false });
const refs = new Map<string, RecipeRef>([
  ['r1', { title: 'Linsensuppe mit sehr langem Namen, der auf dem Handy sicher umbricht', inbox: false }],
  ['r2', { title: 'Ofengemüse', inbox: false }],
  ['r3', { title: 'Neu importiert', inbox: true }],
]);

function show(recipeIds: string[], onOpenRecipe = vi.fn(), onClose = vi.fn()) {
  render(
    <ShoppingItemSheet
      row={row(recipeIds)}
      stores={[]}
      recipes={rowRecipeLinks(recipeIds, refs)}
      onOpenRecipe={onOpenRecipe}
      onDelete={() => undefined}
      onClose={onClose}
    />,
  );
  return { onOpenRecipe, onClose };
}

describe('"Eintrag bearbeiten" shows the recipes of the entry (decision 257)', () => {
  it('no recipe (typed entry): no section', () => {
    show([]);
    expect(screen.queryByRole('heading', { name: /Aus de[mn] Rezept/ })).toBeNull();
  });

  it('one recipe: "Aus dem Rezept" with one button that opens it', () => {
    const { onOpenRecipe, onClose } = show(['r2']);
    const section = screen.getByRole('region', { name: 'Aus dem Rezept' });
    const buttons = within(section).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Ofengemüse']);
    expect(buttons[0]!.className).toContain('min-h-11');
    fireEvent.click(buttons[0]!);
    expect(onOpenRecipe).toHaveBeenCalledWith({ id: 'r2', title: 'Ofengemüse', to: '/recipes/r2' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('two recipes: "Aus den Rezepten", in the order of the row; long titles wrap', () => {
    show(['r1', 'r2']);
    const section = screen.getByRole('region', { name: 'Aus den Rezepten' });
    const buttons = within(section).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual([refs.get('r1')!.title, 'Ofengemüse']);
    expect(buttons[0]!.querySelector('span')!.className).toContain('break-words');
  });

  it('a deleted recipe is left out; with none left there is no section', () => {
    show(['gone', 'r2']);
    expect(within(screen.getByRole('region', { name: 'Aus dem Rezept' })).getAllByRole('button')).toHaveLength(1);
    cleanup();
    show(['gone']);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('a recipe still under "Neu importiert" opens its review as in the inbox', () => {
    expect(rowRecipeLinks(['r3', 'r3'], refs)).toEqual([{ id: 'r3', title: 'Neu importiert', to: '/recipes/r3/edit?review=1' }]);
  });
});
