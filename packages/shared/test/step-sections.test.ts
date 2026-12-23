import { describe, expect, it } from 'vitest';
import baseData from '../data/ingredients.base.json';
import { IngredientCatalog, buildIngredient, findStepAmountSpans, scaleStepText, stepIngredientAmounts, type Ingredient, type RecipeIngredient } from '../src';

const catalog = new IngredientCatalog(baseData as Ingredient[]);
const lookup = (id: string) => catalog.get(id);
const section = (group: string | undefined, ...lines: string[]): RecipeIngredient[] =>
  lines.map((l) => buildIngredient(l, catalog, { ...(group ? { group } : {}), language: group?.startsWith('For ') ? 'en' : 'de' }));

/** "raw source amount [section]" per item of the last step. */
const run = (list: RecipeIngredient[], ...steps: string[]) =>
  stepIngredientAmounts(steps, steps.length - 1, list, lookup).items.map((it) =>
    [it.ingredient.raw, it.source, it.quantity ? `${it.quantity.amount} ${it.quantity.unit ?? ''}`.trim() : '', it.section ? `[${it.section}]` : ''].filter(Boolean).join(' '),
  );
const doubled = (list: RecipeIngredient[], ...steps: string[]) => {
  const step = steps.at(-1)!;
  return scaleStepText(step, findStepAmountSpans(step, list, lookup), 2, String);
};

const salad = [
  ...section('Für die Ofenkartoffeln', '800 g Kartoffeln', '3 EL Olivenöl', '1 TL Salz', '1 Prise Pfeffer'),
  ...section('Für das Salatdressing', '5 EL Olivenöl', '2 EL Zitronensaft', '1 TL Senf', '1 Prise Salz', '2 Prisen Pfeffer'),
  ...section('Für das Topping', '50 g Walnüsse', '1 TL Zitronensaft', '1 TL grobes Meersalz'),
];

describe('same ingredient in several sections (F65, decision 279)', () => {
  it('takes the section whose own ingredients the step names', () => {
    expect(run(salad, 'Kartoffeln mit Olivenöl, Salz und Pfeffer mischen.')).toEqual(['800 g Kartoffeln list', '3 EL Olivenöl list', '1 TL Salz list', '1 Prise Pfeffer list']);
    expect(run(salad, 'Senf, Zitronensaft und Olivenöl verrühren.')).toEqual(['5 EL Olivenöl list', '2 EL Zitronensaft list', '1 TL Senf list']);
  });
  it('takes the section whose heading the step names', () => {
    expect(run(salad, 'Für das Dressing Olivenöl mit Salz verrühren.')).toEqual(['5 EL Olivenöl list', '1 Prise Salz list']);
    const cake = [...section('Für den Teig', '250 g Mehl', '100 g Zucker'), ...section('Für die Zitronensoße', '30 g Zucker', '100 ml Sahne')];
    expect(run(cake, 'Den Hefeteig mit Zucker bestreuen.')).toEqual(['100 g Zucker list']);
    expect(run(cake, 'Zucker für die Sauce schmelzen.')).toEqual(['30 g Zucker list']);
  });
  it('takes no hint from the step before', () => {
    const both = ['3 EL Olivenöl list [Für die Ofenkartoffeln]', '5 EL Olivenöl list [Für das Salatdressing]'];
    expect(run(salad, 'Den Senf in eine Schüssel geben.', 'Mit Olivenöl verrühren.')).toEqual(both);
    expect(run(salad, 'Den Senf in eine Schüssel geben.', 'Das Dressing beiseitestellen.', 'Olivenöl darübergeben.')).toEqual(both);
  });
  it('shows both when two sections are equally likely', () => {
    expect(run(salad, 'Walnüsse und Senf mit Olivenöl mischen.')).toEqual(['3 EL Olivenöl list [Für die Ofenkartoffeln]', '5 EL Olivenöl list [Für das Salatdressing]', '1 TL Senf list', '50 g Walnüsse list']);
  });
  it('shows both when the hints point to different sections', () => {
    const pizza = [...section('Für den Teig', '500 g Mehl', '3 EL Olivenöl', '1 TL Zucker'), ...section('Für den Belag', '400 g Tomaten', '2 EL Olivenöl', '1 TL Zucker'), ...section('Für den Salat', '1 Gurke', '4 EL Olivenöl')];
    const lines = ['3 EL Olivenöl list [Für den Teig]', '2 EL Olivenöl list [Für den Belag]'];
    expect(run(pizza, 'Den Teig mit Tomaten belegen, Olivenöl darüber.')).toEqual([lines[0], '400 g Tomaten list', lines[1]]);
    expect(run(pizza, 'Den Teig mit Tomaten belegen, 1 EL Olivenöl darüber.')).toEqual(['3 EL Olivenöl step 1 EL', '400 g Tomaten list']);
    // all hints agree, although oil and sugar stand elsewhere too
    expect(run(pizza, 'Für den Teig Mehl, Zucker und Olivenöl verrühren.')).toEqual(['500 g Mehl list', '3 EL Olivenöl list', '1 TL Zucker list']);
    expect(run(pizza, 'Zucker und Olivenöl für den Teig verrühren.')).toEqual(['3 EL Olivenöl list', '1 TL Zucker list']);
  });
  it('reads steps with amount and section, as an AI chat writes them', () => {
    expect(run(salad, 'Für das Dressing 2 EL Olivenöl, 1 EL Zitronensaft und 1 TL Senf verrühren.')).toEqual(['5 EL Olivenöl step 2 EL', '2 EL Zitronensaft step 1 EL', '1 TL Senf list']);
    expect(run(salad, '800 g Kartoffeln mit 3 EL Olivenöl für die Ofenkartoffeln mischen.')).toEqual(['800 g Kartoffeln list', '3 EL Olivenöl list']);
    expect(doubled(salad, '2 EL Olivenöl und 1 TL Senf für das Dressing verrühren.')).toBe('4 EL Olivenöl und 2 TL Senf für das Dressing verrühren.');
  });
  it('counts all kinds of salt as one', () => {
    expect(run(salad, 'Walnüsse mit Salz rösten.')).toEqual(['50 g Walnüsse list', '1 TL grobes Meersalz list']);
    expect(run(salad, 'Mit Salz würzen.')).toEqual(['1 TL Salz list [Für die Ofenkartoffeln]', '1 Prise Salz list [Für das Salatdressing]', '1 TL grobes Meersalz list [Für das Topping]']);
    expect(run(salad, 'Kartoffeln mit Meersalz bestreuen.')).toEqual(['800 g Kartoffeln list', '1 TL grobes Meersalz list']);
    expect(run(salad, 'Kartoffeln in Salzwasser kochen.')).toEqual(['800 g Kartoffeln list', '1 TL Salz utility', 'Wasser implied']);
  });
  it('keeps "Salz und Pfeffer" of the section only', () => {
    const list = [...section('Für den Teig', '250 g Mehl', '1 TL Salz'), ...section('Für den Belag', '200 g Tomaten', 'Salz und Pfeffer')];
    expect(run(list, 'Tomaten mit Salz und Pfeffer würzen.')).toEqual(['200 g Tomaten list', 'Salz und Pfeffer list']);
  });

  const cake = [...section('Für den Teig', '250 g Mehl', '100 g Zucker', '1 Prise Salz'), ...section('Für den Guss', '200 g Schmand', '30 g Zucker', 'Salz')];
  it('shows both with their section when nothing tells them apart', () => {
    expect(run(cake, 'Zucker abwiegen.')).toEqual(['100 g Zucker list [Für den Teig]', '30 g Zucker list [Für den Guss]']);
  });
  it('shows the same ingredient without amounts only once', () => {
    const list = [...section('Für den Teig', '250 g Mehl', 'Salz'), ...section('Für den Guss', '200 g Schmand', 'Salz')];
    expect(run(list, 'Salz bereitstellen.')).toEqual(['Salz list']);
    expect(run(cake, 'Etwas Zucker bereitstellen.')).toEqual(['100 g Zucker some']);
  });
  it('keeps both when the step names own ingredients of both sections', () => {
    expect(run(cake, 'Mehl sieben.', 'Mehl, Schmand und Zucker abwiegen.')).toEqual(['250 g Mehl list', '100 g Zucker list [Für den Teig]', '200 g Schmand list', '30 g Zucker list [Für den Guss]']);
  });
  it('lines above the first heading are a section of their own', () => {
    const list = [...section(undefined, '250 g Mehl', '100 g Zucker'), ...section('Für den Guss', '30 g Zucker')];
    expect(run(list, 'Mehl und Zucker mischen.')).toEqual(['250 g Mehl list', '100 g Zucker list']);
    expect(run(list, 'Zucker abwiegen.')).toEqual(['100 g Zucker list', '30 g Zucker list [Für den Guss]']);
  });

  it('reads and scales the amount in the text', () => {
    expect(run(salad, 'Senf mit 2 EL Olivenöl verrühren.')).toEqual(['5 EL Olivenöl step 2 EL', '1 TL Senf list']);
    expect(doubled(salad, 'Senf mit 2 EL Olivenöl verrühren.')).toBe('Senf mit 4 EL Olivenöl verrühren.');
  });
  it('shows the amount of the step once when the section is unclear', () => {
    expect(run(cake, '2 EL Zucker abwiegen.')).toEqual(['100 g Zucker step 2 EL']);
    expect(stepIngredientAmounts(['2 EL Zucker abwiegen.'], 0, cake, lookup).items[0]!.unclear).toBe(true);
    expect(doubled(cake, '2 EL Zucker abwiegen.')).toBe('4 EL Zucker abwiegen.');
    expect(run(cake, '50 g Zucker mit Mehl und 20 g Zucker mit Schmand mischen.')).toEqual(['250 g Mehl list', '100 g Zucker step 70 g', '200 g Schmand list']);
  });
  it('shows both lines when more than the amount may be meant', () => {
    const both = ['100 g Zucker list [Für den Teig]', '30 g Zucker list [Für den Guss]'];
    expect(run(cake, '30 g Zucker mit Schmand, den Zucker mit Mehl mischen.').filter((x) => x.includes('Zucker'))).toEqual(both);
    expect(run(cake, '2 EL Zucker abwiegen, den restlichen Zucker wegstellen.')).toEqual(both);
    expect(run(cake, '20 g Zucker abwiegen.', 'Den restlichen Zucker abwiegen.')).toEqual(both);
    expect(run(cake, '20 g Zucker abwiegen.', 'Den restlichen Zucker mit Mehl mischen.')).toEqual(['250 g Mehl list', '100 g Zucker list']);
    expect(run(cake, 'Die Hälfte vom Zucker abwiegen.')).toEqual(both);
  });
  it('counts the rest within the section', () => {
    const steps = ['Kartoffeln mit 1 EL Olivenöl mischen.', 'Senf mit 2 EL Olivenöl verrühren.', 'Das restliche Olivenöl unter das Dressing rühren.'];
    expect(run(salad, ...steps)).toEqual(['5 EL Olivenöl rest 3 EL']);
    expect(run(salad, ...steps.slice(0, 2), 'Das restliche Olivenöl über die Kartoffeln geben.')).toEqual(['800 g Kartoffeln list', '3 EL Olivenöl rest 2 EL']);
  });
  it('changes nothing without sections, also for an ingredient listed twice', () => {
    const list = section(undefined, '5 EL Olivenöl', '4 EL Olivenöl', '1 TL Senf');
    expect(run(list, 'Senf und Olivenöl verrühren.')).toEqual(['5 EL Olivenöl list', '4 EL Olivenöl list', '1 TL Senf list']);
    expect(doubled(list, '2 EL Olivenöl erhitzen.')).toBe('2 EL Olivenöl erhitzen.');
  });
  it('reads English headings', () => {
    const list = [...section('For the dough', '250 g flour', '2 tbsp olive oil'), ...section('For the dressing', '1 tsp mustard', '4 tbsp olive oil')];
    expect(run(list, 'Whisk the olive oil for the dressing.')).toEqual(['4 tbsp olive oil list']);
  });
});

describe('what runs on its own meanwhile (F66, decision 280)', () => {
  const list = section(undefined, '800 g Kartoffeln', '1 Salat', '200 ml Sahne', '250 g Nudeln', '2 Möhren');
  const start = 'Kartoffeln, Möhren, Nudeln, Sahne und Salat bereitstellen.';
  it('leaves out the ingredient of the side clause', () => {
    expect(run(list, start, 'Während die Kartoffeln backen, den Salat waschen.')).toEqual(['1 Salat list']);
    expect(run(list, start, 'Den Salat waschen, während die Kartoffeln im Ofen sind.')).toEqual(['1 Salat list']);
    expect(run(list, start, 'Solange die Kartoffeln noch ca. 20 Minuten garen, den Salat waschen.')).toEqual(['1 Salat list']);
    expect(run(list, start, 'Während Kartoffeln, Möhren und Nudeln kochen, den Salat waschen.')).toEqual(['1 Salat list']);
    expect(run(list, start, 'While the Kartoffeln cook in the oven, wash the Salat.')).toEqual(['1 Salat list']);
  });
  it('keeps it when the clause is something you do, or no clause', () => {
    expect(run(list, start, 'Rühren, während die Sahne langsam einläuft.')).toEqual(['200 ml Sahne list']);
    expect(run(list, start, 'Während des Kochens die Kartoffeln wenden.')).toEqual(['800 g Kartoffeln list']);
    expect(run(list, start, 'Während der Backzeit die Nudeln kochen, dann abgießen.')).toEqual(['250 g Nudeln list']);
    expect(run(list, start, 'Währenddessen die Nudeln kochen.')).toEqual(['250 g Nudeln list']);
    expect(run(list, start, 'Während du die Nudeln kochst, Salat waschen.')).toEqual(['1 Salat list', '250 g Nudeln list']);
    expect(run(list, start, 'Solange die Nudeln kochen, bis sie weich sind.')).toEqual(['250 g Nudeln list']);
  });
  it('needs a comma, else the whole sentence would go', () => {
    expect(run(list, start, 'Während die Kartoffeln backen den Salat waschen.')).toEqual(['800 g Kartoffeln list', '1 Salat list']);
    expect(run(list, start, 'Während die Kartoffeln backen die Nudeln kochen, dann abgießen.')).toEqual(['800 g Kartoffeln list', '250 g Nudeln list']);
  });
  it('keeps "wenn", "sobald", "nachdem"', () => {
    for (const w of ['Wenn', 'Sobald', 'Nachdem']) expect(run(list, start, `${w} die Kartoffeln gar sind, den Salat waschen.`)).toEqual(['800 g Kartoffeln list', '1 Salat list']);
  });
  it('keeps a clause that names an amount', () => {
    expect(run(list, start, 'Während 500 g Kartoffeln kochen, den Salat waschen.')).toEqual(['800 g Kartoffeln step 500 g', '1 Salat list']);
    expect(doubled(list, 'Während 500 g Kartoffeln kochen, den Salat waschen.')).toBe('Während 1000 g Kartoffeln kochen, den Salat waschen.');
    // positions stay valid behind a blanked clause
    expect(doubled(list, 'Während die Kartoffeln backen, 100 ml Sahne schlagen.')).toBe('Während die Kartoffeln backen, 200 ml Sahne schlagen.');
  });
  it('keeps an ingredient no earlier step names', () => {
    const step = 'Während die Nudeln kochen, den Salat waschen.';
    expect(run(list, step)).toEqual(['1 Salat list', '250 g Nudeln list']);
    expect(run(list, 'Die Sahne schlagen.', step)).toEqual(['1 Salat list', '250 g Nudeln list']);
    // named before only in such a clause, too
    expect(run(list, step, 'Während die Nudeln kochen, die Sahne schlagen.')).toEqual(['200 ml Sahne list', '250 g Nudeln list']);
    expect(run(list, 'Die Kartoffeln schälen.', 'Während Kartoffeln und Nudeln kochen, den Salat waschen.')).toEqual(['1 Salat list', '250 g Nudeln list']);
  });
  it('gives no hint for the section', () => {
    expect(run(salad, 'Während die Kartoffeln backen, Senf und Olivenöl verrühren.')).toEqual(['800 g Kartoffeln list', '5 EL Olivenöl list', '1 TL Senf list']);
  });
});

describe('"etwas Olivenöl" shows only the name (F67, decision 280)', () => {
  const list = section(undefined, '5 EL Olivenöl', '2 EL Zitronensaft', '1 TL Salz', '1 TL Pfeffer', '100 g Butter');
  it('has no amount after "etwas", "ein wenig", "some"', () => {
    for (const w of ['Etwas', 'Ein wenig', 'Ein bisschen', 'Etwas gutes', 'Some', 'A little']) expect(run(list, `${w} Olivenöl erhitzen.`), w).toEqual(['5 EL Olivenöl some']);
  });
  it('is about the next ingredient only', () => {
    expect(run(list, 'Mit etwas Zitronensaft, Salz und Pfeffer abschmecken.')).toEqual(['2 EL Zitronensaft some', '1 TL Salz list', '1 TL Pfeffer list']);
  });
  it('gives way to an amount in the same step', () => {
    expect(run(list, '2 EL Olivenöl erhitzen, später etwas Olivenöl nachgießen.')).toEqual(['5 EL Olivenöl step 2 EL']);
    expect(run(list, 'Die Hälfte der Butter schmelzen, etwas Butter dazugeben.')).toEqual(['100 g Butter half 50 g']);
  });
  it('is no amount as an adverb', () => {
    expect(run(list, 'Etwas später Butter zugeben.')).toEqual(['100 g Butter list']);
    expect(run(list, 'Die etwas weiche Butter zugeben.')).toEqual(['100 g Butter list']);
    expect(run(list, 'Etwas ruhen lassen die Butter zugeben.')).toEqual(['100 g Butter list']);
    expect(run(list, 'Bei Bedarf Butter zugeben.')).toEqual(['100 g Butter list']);
  });
  it('does not change the rest in later steps', () => {
    expect(run(list, 'Etwas Olivenöl erhitzen.', 'Das restliche Olivenöl dazu.')).toEqual(['5 EL Olivenöl list']);
    expect(run(list, 'Etwas Olivenöl erhitzen.', '2 EL Olivenöl dazu.', 'Das restliche Olivenöl dazu.')).toEqual(['5 EL Olivenöl rest 3 EL']);
  });
});

describe('section headings repeated in the steps (F71, decision 289)', () => {
  const bowl = [
    ...section('Für Reis und Gemüse', '150 g Reis', '2 Zucchini', '1 EL Zitronensaft oder Apfelessig'),
    ...section('Für die Erdnuss-Creme', '3 EL Erdnussmus', '2 Erdnüsse', '100 ml heißes Nudelwasser'),
  ];
  const steps = ['Für Reis und Gemüse den Reis kochen.', 'Für die Erdnuss-Creme 3 EL Erdnussmus mit 2 Erdnüssen verrühren.'];

  it('does not take the heading for an ingredient', () => {
    expect(run(bowl, ...steps, 'Für Reis und Gemüse 2 Zucchini würfeln.')).toEqual(['2 Zucchini list']);
    expect(run(bowl, ...steps, 'Die Zucchini mit der Erdnuss-Creme mischen.')).toEqual(['2 Zucchini list']);
    expect(run(bowl, ...steps, 'Reis und Gemüse mischen.')).toEqual(['150 g Reis list']);
  });
  it('keeps the ingredient when the step names it besides the heading', () => {
    expect(run(bowl, steps[0]!)).toEqual(['150 g Reis list']);
  });
  it('keeps an ingredient that no step names otherwise', () => {
    expect(run(bowl, 'Für Reis und Gemüse alles garen.')).toEqual(['150 g Reis list']);
  });
  it('keeps a heading that is an ingredient itself', () => {
    const list = [...section('Tomatensauce', '200 g Tomatensauce'), ...section('Nudeln', '100 g Nudeln')];
    expect(run(list, 'Die Tomatensauce erwärmen.', 'Nudeln mit Tomatensauce mischen.')).toEqual(['200 g Tomatensauce list', '100 g Nudeln list']);
  });
  it('shows listed pasta water without an extra "Wasser"', () => {
    expect(run(bowl, '40 ml heißes Nudelwasser einrühren.')).toEqual(['100 ml heißes Nudelwasser step 40 ml']);
    expect(run(bowl, 'Zucchini in Nudelwasser garen.')).toEqual(['2 Zucchini list', '100 ml heißes Nudelwasser list']);
  });
  it('scales the amount before "A oder B"', () => {
    expect(doubled(bowl, '1 EL Zitronensaft oder Apfelessig zugeben.')).toBe('2 EL Zitronensaft oder Apfelessig zugeben.');
    const peppers = section(undefined, '1 rote oder gelbe Paprika', '1 rote Zwiebel');
    expect(run(peppers, 'Die rote Zwiebel würfeln.')).toEqual(['1 rote Zwiebel list']);
  });
  it('does not move an amount, "die Hälfte" or "etwas" of the finished dish to the next ingredient', () => {
    const pasta = [...section('Tomatensauce', '400 g Tomaten'), ...section('Nudeln', '250 g Nudeln')];
    expect(run(pasta, 'Die Tomaten einkochen.', 'Die Hälfte der Tomatensauce über die Nudeln geben.')).toEqual(['250 g Nudeln list']);
    expect(run(bowl, ...steps, 'Etwas Erdnuss-Creme über die Zucchini geben.')).toEqual(['2 Zucchini list']);
    expect(run(bowl, ...steps, '3 EL Erdnuss-Creme über die Zucchini geben.')).toContain('2 Zucchini list');
  });
  it('keeps an ingredient that is only named in a side clause otherwise', () => {
    const both = ['Für Reis und Gemüse die Zucchini schneiden.', 'Während der Reis kocht, die Zucchini braten.'];
    expect(run(bowl, both[0]!, both[1]!)).toEqual(['2 Zucchini list']);
    expect(stepIngredientAmounts(both, 0, bowl, lookup).items.map((it) => it.ingredient.raw)).toEqual(['150 g Reis', '2 Zucchini']);
  });
  it('decides word by word in a heading with two ingredients', () => {
    const list = section('Für Reis und Bohnen', '150 g Reis', '1 Dose Bohnen');
    expect(run(list, 'Für Reis und Bohnen den Reis kochen.', 'Für Reis und Bohnen die Dose abgießen.')).toEqual(['1 Dose Bohnen list']);
  });
  it('reads short names, basics and hyphens in "A oder B"', () => {
    expect(run(section(undefined, '1 Ei oder Leinsamen'), 'Den Teig in ein Tuch wickeln.')).toEqual([]);
    expect(doubled(section(undefined, '2 EL Öl oder Butter'), '2 EL Öl oder Butter erhitzen.')).toBe('4 EL Öl oder Butter erhitzen.');
    expect(doubled(section(undefined, '1 EL Ahorn-Sirup oder Honig'), '1 EL Ahorn-Sirup oder Honig zugeben.')).toBe('2 EL Ahorn-Sirup oder Honig zugeben.');
  });
  it('keeps a heading that is one ingredient', () => {
    const list = [...section('Für die Nudeln', '250 g Nudeln'), ...section('Für die Soße', '200 g Tomaten')];
    const both = ['Für die Nudeln Salzwasser aufkochen und 8 Minuten garen.', 'Nudeln mit der Soße mischen.'];
    expect(stepIngredientAmounts(both, 0, list, lookup).items[0]!.ingredient.raw).toBe('250 g Nudeln');
  });
  it('keeps the measured water for rice named in the heading only', () => {
    const list = section('Für Reis und Gemüse', '200 g Reis', '400 ml Wasser');
    const both = ['Für Reis und Gemüse Wasser zum Kochen bringen und quellen lassen.', 'Reis abschmecken.'];
    expect(stepIngredientAmounts(both, 0, list, lookup).items.map((it) => `${it.ingredient.raw} ${it.source}`)).toEqual(['200 g Reis list', '400 ml Wasser list']);
  });
  it('keeps the heading when the ingredient is in another section too', () => {
    const list = [...section('Für den Teig', '200 g Mehl', '100 g Butter'), ...section('Für die Nudeln mit Butter', '250 g Nudeln', '20 g Butter')];
    expect(run(list, 'Mehl und Butter verkneten.', 'Nudeln kochen.', 'Für die Nudeln mit Butter alles schwenken.')).toContain('20 g Butter list');
  });
  it('does not take English pasta water for the pasta', () => {
    expect(run(section('For the pasta', '300 g pasta', '2 l water'), 'Reserve some of the pasta water.')).toContain('2 l water utility');
  });
  it('prefers another line over "A oder B"', () => {
    const list = section(undefined, '100 g brauner Zucker', '1 EL Zucker oder Honig');
    expect(doubled(list, '100 g Zucker unterrühren.')).toBe('200 g Zucker unterrühren.');
  });
  it('does not take the water of rice that cooks on the side', () => {
    const list = section(undefined, '200 g Reis', '400 ml Wasser', '1 TL Salz', '500 g Brokkoli');
    expect(run(list, 'Reis in Wasser aufkochen.', 'Während der Reis gart, den Brokkoli in Salzwasser kochen.')).toContain('400 ml Wasser utility');
  });
  it('keeps a heading about one ingredient with an adjective', () => {
    const list = section('Für die roten Linsen', '200 g rote Linsen', '500 ml Gemüsebrühe');
    const both = ['Für die roten Linsen die Gemüsebrühe aufkochen.', 'Die Linsen abschmecken.'];
    expect(stepIngredientAmounts(both, 0, list, lookup).items).toHaveLength(2);
  });
  it('reads the longer heading first', () => {
    const list = [...section('Für die Soße', '200 g Tomaten'), ...section('Für Nudeln und Soße', '250 g Nudeln', '50 g Käse')];
    expect(run(list, 'Nudeln kochen.', 'Für Nudeln und Soße den Käse reiben.')).toEqual(['50 g Käse list']);
  });
  it('keeps the salt of "salted water" next to another water', () => {
    const list = section('For the noodles', '200 g noodles', '200 ml sparkling water', '1 tsp salt');
    expect(run(list, 'Boil the noodles in salted water.')).toContain('1 tsp salt utility');
  });
  it('does not take "Puderzucker" for "Zucker oder Ahornsirup"', () => {
    expect(run(section(undefined, '2 EL Zucker oder Ahornsirup'), 'Mit Puderzucker bestäuben.')).toEqual([]);
  });
  it('prefers the own line of a hyphenated name over "A oder B"', () => {
    const list = section(undefined, '200 ml Kokos-Milch', '2 EL Kokos-Milch oder Sahne');
    expect(run(list, '200 ml Kokos-Milch angießen.')).toEqual(['200 ml Kokos-Milch list']);
  });
  it('keeps a dish heading that is another name of a list line', () => {
    const list = [...section('Für den Strudelteig', '1 Packung Filoteig'), ...section('Für die Füllung', '3 Äpfel')];
    expect(run(list, 'Den Filoteig auftauen lassen.', 'Den Strudelteig ausrollen.')).toEqual(['1 Packung Filoteig list']);
  });
  it('does not count pasta water as naming the pasta', () => {
    const list = section('For the pasta and sauce', '300 g pasta');
    const both = ['For the pasta and sauce, boil until al dente.', 'Loosen with some pasta water.'];
    expect(stepIngredientAmounts(both, 0, list, lookup).items.map((it) => it.ingredient.raw)).toEqual(['300 g pasta']);
  });
  it('keeps the heading in the first step that names nothing else', () => {
    const list = [...section('Für Nudeln und Soße', '250 g Nudeln', '1 TL Salz'), ...section('Für den Salat', '1 Gurke')];
    const both = ['Für Nudeln und Soße Salzwasser aufkochen und 8 Minuten garen.', 'Nudeln mit der Soße mischen.'];
    expect(stepIngredientAmounts(both, 0, list, lookup).items[0]!.ingredient.raw).toBe('250 g Nudeln');
  });
  it('does not count an amount of the finished dish as naming the ingredient', () => {
    const both = ['Für die Erdnuss-Creme alles glatt rühren.', '2 EL Erdnuss-Creme über die Zucchini geben.'];
    expect(stepIngredientAmounts(both, 0, bowl, lookup).items.map((it) => it.ingredient.raw)).toContain('2 Erdnüsse');
  });
  it('prefers an inflected own line over "A oder B"', () => {
    expect(run(section(undefined, '1 reife Quitte', '200 g Quitten oder Birnen'), 'Die Quitten schälen.')).toContain('1 reife Quitte list');
  });
  it('finds a hyphenated alternative next to the plain food', () => {
    const list = section(undefined, '500 ml Milch', '2 EL Hafer-Milch oder Sahne');
    expect(run(list, '2 EL Hafer-Milch zugeben.')).toEqual(['2 EL Hafer-Milch oder Sahne list']);
    expect(doubled(list, '2 EL Hafer-Milch zugeben.')).toBe('4 EL Hafer-Milch zugeben.');
  });
  it('keeps "ohne" before the finished dish', () => {
    const list = [...section('Tomatensauce', '400 g Tomaten'), ...section('Nudeln', '250 g Nudeln')];
    expect(run(list, 'Die Tomaten einkochen.', 'Nudeln ohne Tomatensauce und Salz servieren.')).toEqual(['250 g Nudeln list']);
  });
  it.each(['Für die roten, weichen Linsen', 'Für die Linsen und zum Servieren'])('keeps the heading "%s", which is about one food', (heading) => {
    const both = [`${heading} die Gemüsebrühe aufkochen.`, 'Linsen abschmecken.'];
    expect(stepIngredientAmounts(both, 0, section(heading, '200 g rote Linsen', '500 ml Gemüsebrühe'), lookup).items).toHaveLength(2);
  });
  it('takes the heading for the ingredient only once, and not next to a measured oil', () => {
    const list = section('Für Pasta und Gemüse', '160 g Pasta', '200 g Karotten', '2 EL Olivenöl', 'Salz');
    const all = ['Für Pasta und Gemüse den Backofen vorheizen.', 'Für Pasta und Gemüse Salzwasser aufkochen.', 'Für Pasta und Gemüse 2 EL Olivenöl erhitzen.', 'Die Pasta garen.'];
    const has = (steps: string[]) => steps.map((_, i) => stepIngredientAmounts(steps, i, list, lookup).items.some((it) => it.ingredient.raw === '160 g Pasta'));
    expect(has(all)).toEqual([true, false, false, true]);
    expect(has(all.slice(2))).toEqual([false, true]);
  });
  it('keeps headings about one food with adjectives or additions', () => {
    const tofu = section('For the crispy, spicy tofu', '400 g tofu', '2 tbsp cornstarch');
    expect(run(tofu, 'Press the tofu.', 'For the crispy, spicy tofu, toss with the cornstarch.')).toHaveLength(2);
    const pasta = section('Für die Nudeln mit Butter und Käse', '250 g Nudeln', '20 g Butter', '50 g Käse', '1 Zwiebel');
    expect(run(pasta, 'Nudeln, Butter und Käse bereitstellen.', 'Für die Nudeln mit Butter und Käse die Zwiebel würfeln.')).toContain('250 g Nudeln list');
  });
  it('keeps English headings with "and"', () => {
    const list = section('For the sweet and sour chicken', '400 g chicken', '2 tbsp cornstarch');
    expect(run(list, 'Dice the chicken.', 'For the sweet and sour chicken, toss with the cornstarch.')).toHaveLength(2);
  });
  it('counts listed pasta water and a bare number after the heading as ingredients of the step', () => {
    const both = ['Für die Erdnuss-Creme 100 ml heißes Nudelwasser abschöpfen.', '3 EL Erdnussmus und 2 Erdnüsse verrühren.'];
    expect(stepIngredientAmounts(both, 0, bowl, lookup).items.map((it) => it.ingredient.raw)).toEqual(['100 ml heißes Nudelwasser']);
    const list = section('Für Pasta und Gemüse', '160 g Pasta', '200 g Karotten');
    expect(run(list, 'Die Pasta kochen.', 'Für Pasta und Gemüse 2 Karotten würfeln.').join()).not.toContain('Pasta');
  });
});
