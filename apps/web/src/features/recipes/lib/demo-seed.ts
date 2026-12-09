import { buildIngredient, type RecipeDraft } from '@recip/shared';
import { getCatalog } from '../../../services/catalog';
import { addToCollection, createCollection } from '../../../services/collections';
import { addNote, markCooked, rateRecipe, saveRecipe, setFavorite, saveRecipes } from '../../../services/recipes';
import { saveProfile, setLocal } from '../../../services/settings';
import { getRecipeViews } from '../../../services/recipes';
import { generateRecipes } from './sample-data';

interface Demo {
  title: string;
  description: string;
  cuisine: string;
  servings: number;
  total: number;
  ingredients: string[];
  steps: string[];
  tags: string[];
  temperature?: 'hot' | 'cold';
}

const demos: Demo[] = [
  {
    title: 'Zucchini-Pfanne mit Feta',
    description: 'Schnelle Pfanne mit Sommergemüse und cremigem Feta.',
    cuisine: 'mediterranean',
    servings: 2,
    total: 25,
    ingredients: ['Für das Gemüse:', '2 Zucchini', '1 Zwiebel', '2 Knoblauchzehen', '2 EL Olivenöl', 'Für on top:', '100 g Feta', '1 Handvoll Basilikum', 'Salz', 'Pfeffer', '1 Drachenfrucht'],
    steps: [
      'Zucchini und Zwiebel würfeln, den Knoblauch fein hacken.',
      'Olivenöl in einer großen Pfanne erhitzen und die Zwiebel 3 Minuten glasig anbraten.',
      'Zucchini und Knoblauch zugeben und weitere 8 Minuten bei mittlerer Hitze braten.',
      'Mit Salz und Pfeffer abschmecken, Feta darüberbröseln und mit Basilikum servieren.',
    ],
    tags: ['schnell', 'Pfanne', 'Sommer'],
  },
  {
    title: 'Linsen-Curry mit Kokosmilch',
    description: 'Cremiges Curry aus roten Linsen – wärmt von innen.',
    cuisine: 'indian',
    servings: 4,
    total: 35,
    ingredients: ['250 g rote Linsen', '400 ml Kokosmilch', '1 Zwiebel', '2 TL Currypulver', '1 Dose gehackte Tomaten', '1 EL Öl', 'Salz'],
    steps: ['Zwiebel würfeln und im Öl anschwitzen.', 'Currypulver kurz mitrösten, dann Linsen, Tomaten und Kokosmilch zugeben.', 'Alles 20 Minuten köcheln lassen, dabei gelegentlich umrühren.', 'Mit Salz abschmecken.'],
    tags: ['vegan', 'Meal Prep'],
  },
  {
    title: 'Spaghetti Pomodoro',
    description: 'Der Klassiker – mehr braucht es nicht.',
    cuisine: 'italian',
    servings: 2,
    total: 20,
    ingredients: ['200 g Spaghetti', '400 g Tomaten', '2 Knoblauchzehen', '2 EL Olivenöl', 'Salz', 'Basilikum'],
    steps: ['Nudeln in Salzwasser 9 Minuten al dente kochen.', 'Knoblauch im Öl anbraten, Tomaten zugeben und 10 Minuten einköcheln.', 'Nudeln untermischen und mit Basilikum servieren.'],
    tags: ['schnell'],
  },
  {
    title: 'Gurkensalat mit Joghurt',
    description: 'Frisch, kühl und in fünf Minuten fertig.',
    cuisine: 'oriental',
    servings: 2,
    total: 10,
    ingredients: ['1 Gurke', '150 g Joghurt', '1 EL Zitronensaft', 'Salz', 'Dill'],
    steps: ['Gurke hobeln und salzen.', 'Mit Joghurt, Zitronensaft und Dill mischen.'],
    tags: ['Beilage', 'kalt'],
    temperature: 'cold',
  },
  {
    title: 'Hähnchen-Reispfanne',
    description: 'Alltagsgericht mit Gemüse und Reis.',
    cuisine: 'asian',
    servings: 4,
    total: 40,
    ingredients: ['400 g Hähnchenbrust', '250 g Reis', '1 Paprika', '2 EL Sojasauce', '1 EL Öl'],
    steps: ['Reis nach Packungsangabe garen.', 'Hähnchen in Streifen schneiden und 6 Minuten braten.', 'Paprika und Sojasauce zugeben, 5 Minuten garen und mit dem Reis mischen.'],
    tags: ['Alltag'],
  },
  {
    title: 'Kürbissuppe',
    description: 'Samtig mit einem Hauch Ingwer.',
    cuisine: 'german',
    servings: 4,
    total: 45,
    ingredients: ['1 Hokkaido-Kürbis', '1 Zwiebel', '1 Stück Ingwer', '800 ml Gemüsebrühe', '100 ml Sahne'],
    steps: ['Kürbis würfeln, Zwiebel und Ingwer hacken.', 'Alles anschwitzen, mit Brühe aufgießen und 20 Minuten kochen.', 'Pürieren und die Sahne einrühren.'],
    tags: ['Herbst'],
  },
];

let running: Promise<void> | undefined;

/**
 * Dev/demo only (`?seed=demo`): invented recipes, two profiles, one collection – nothing real.
 * Runs once at a time: the list page can mount twice (StrictMode, quick re-render) before the
 * first run has saved anything, which used to seed everything twice (U32).
 */
export function seedDemo(opts: { extraRecipes?: number } = {}): Promise<void> {
  running ??= seedOnce(opts).finally(() => {
    running = undefined;
  });
  return running;
}

async function seedOnce(opts: { extraRecipes?: number }): Promise<void> {
  if ((await getRecipeViews({ includeInbox: true })).length > 0) return;
  const catalog = await getCatalog();
  const anna = await saveProfile('Anna');
  await saveProfile('Ben');
  await setLocal('profileId', anna.id);
  const ids: string[] = [];
  for (const d of demos) {
    let group: string | undefined;
    const ingredients = d.ingredients.flatMap((line) => {
      if (line.endsWith(':')) {
        group = line.slice(0, -1);
        return [];
      }
      return [buildIngredient(line, catalog, group ? { group } : {})];
    });
    const draft: RecipeDraft = {
      title: d.title,
      description: d.description,
      language: 'de',
      servings: d.servings,
      totalTimeMin: d.total,
      ingredients,
      steps: d.steps,
      diet: 'vegetarian',
      cuisine: d.cuisine,
      temperature: d.temperature ?? 'hot',
      tags: d.tags,
    };
    ids.push((await saveRecipe(draft)).id);
  }
  await setFavorite(ids[0]!, true);
  await setFavorite(ids[2]!, true);
  await rateRecipe(ids[0]!, 5);
  await rateRecipe(ids[1]!, 4);
  await markCooked(ids[0]!);
  await addNote(ids[0]!, 'Mit etwas Zitronenabrieb noch frischer.');
  const c = await createCollection({ name: 'Schnell am Abend', emoji: '🌿', color: 'sage' });
  await addToCollection(c.id, [ids[0]!, ids[2]!, ids[3]!]);
  if (opts.extraRecipes) {
    await saveRecipes(
      generateRecipes(opts.extraRecipes).map((r) => {
        const { id: _id, updatedAt: _u, createdAt: _c, ...draft } = r;
        return draft;
      }),
    );
  }
}
