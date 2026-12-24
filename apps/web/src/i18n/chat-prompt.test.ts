import { describe, expect, it } from 'vitest';
import { cuisines, mealTypes, recipeFromChatText } from '@recip/shared';
import { t } from './index';

describe('AI chat prompt (decisions 223, 251)', () => {
  it('always asks for the three times and says what each one means', () => {
    const lines = t.import.chat.prompt.split('\n').filter((l) => l.startsWith('- prepTime'));
    expect(lines).toEqual([
      '- prepTime, cookTime, totalTime: Dauer im Format ISO 8601, z. B. PT30M, immer angeben. Nennt das Gespräch eine Zeit, diese übernehmen. Fehlt eine Zeit, realistisch schätzen. prepTime ist die aktive Arbeitszeit, cookTime die Zeit auf dem Herd oder im Ofen, totalTime die gesamte Dauer mit Ruhe- und Wartezeiten.',
    ]);
    expect(t.import.chat.prompt).not.toContain('nur wenn bekannt');
  });
});

describe('AI chat prompt: amounts per step, meal type and cuisine (decision 282)', () => {
  const line = (key: string) => t.import.chat.prompt.split('\n').filter((l) => l.startsWith(`- ${key}`));

  it('asks for the amounts in every step, and for the ingredient group only when it is unclear (decision 290)', () => {
    expect(line('recipeInstructions')).toEqual([
      '- recipeInstructions: Liste von HowToStep mit text, ein Arbeitsschritt pro Eintrag, ohne Nummern. Im text jede Zutat, die in diesem Schritt dazukommt, mit demselben Namen wie in recipeIngredient und mit der Menge nennen, die hier gebraucht wird, z. B. "2 EL Olivenöl und 1 TL Salz verrühren". Wird eine Zutat auf mehrere Schritte verteilt, in jedem Schritt nur die Teilmenge nennen; zusammen ergeben sie die Menge aus recipeIngredient. Hat eine Zutat dort keine Menge, auch im Schritt keine nennen. Die Zutatengruppe nur nennen, wenn dieselbe Zutat in mehreren Gruppen steht und sonst unklar wäre, welche gemeint ist, z. B. "2 EL Olivenöl für das Dressing". Sonst Schritte nicht mit "Für den Teig" oder Ähnlichem einleiten.',
    ]);
  });

  it('lists every meal type and every cuisine of reciP', () => {
    expect(line('recipeCategory')).toEqual([
      '- recipeCategory: genau eine Gerichtart aus dieser Liste: Frühstück, Hauptgericht, Beilage, Salat, Suppe, Dessert, Backen, Snack, Getränk',
    ]);
    expect(line('recipeCuisine')).toEqual([
      '- recipeCuisine: genau eine Küche aus dieser Liste, "Sonstige", wenn keine passt: Deutsch, Italienisch, Mediterran, Französisch, Spanisch, Orientalisch, Indisch, Asiatisch, Thailändisch, Japanisch, Chinesisch, Koreanisch, Vietnamesisch, Mexikanisch, Amerikanisch, Afrikanisch, Sonstige',
    ]);
    expect(line('keywords')).toEqual(['- keywords: nur wenn sie passen']);
  });

  it('every label from the prompt is read back as its id', () => {
    const labels = (key: string) => line(key)[0]!.split(': ').pop()!.split(', ');
    const read = (recipeCategory: string, recipeCuisine: string) =>
      recipeFromChatText(JSON.stringify({ '@type': 'Recipe', name: 'Abendteller', recipeIngredient: ['100 g Reis'], recipeCategory, recipeCuisine }))!;
    expect(labels('recipeCategory').map((l) => read(l, '').mealType)).toEqual(mealTypes.map((m) => [m.id]));
    expect(labels('recipeCuisine').map((l) => read('', l).cuisine)).toEqual(cuisines.map((c) => c.id));
  });
});
