import { repos } from '../repositories';
import { useLive } from './live';

/** Numbers for the bar on "Mehr" (decision 174). Deleted records never count. */
export interface LibraryCounts {
  /** Recipes in the collection (not the ones still waiting under "Neu importiert"). */
  recipes: number;
  collections: number;
  /** Imported recipes waiting to be checked ("Neu importiert"). */
  inbox: number;
}

export async function getLibraryCounts(): Promise<LibraryCounts> {
  const [recipes, collections] = await Promise.all([repos.recipes.all(), repos.collections.all()]);
  const inbox = recipes.filter((r) => r.inbox).length;
  return { recipes: recipes.length - inbox, collections: collections.length, inbox };
}

export function useLibraryCounts(): LibraryCounts | undefined {
  return useLive(() => getLibraryCounts(), []);
}

/** Number of imported recipes to check; badge of "Neu importiert". */
export function useInboxCount(): number | undefined {
  return useLibraryCounts()?.inbox;
}
