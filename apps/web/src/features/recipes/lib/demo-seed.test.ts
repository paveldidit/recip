import { beforeAll, expect, it } from 'vitest';
import { initDevice } from '../../../data/device';
import { getRecipeViews } from '../../../services/recipes';
import { seedDemo } from './demo-seed';

beforeAll(async () => {
  await initDevice();
});

it('seeds the demo recipes once, even when started twice at the same time (U32)', async () => {
  await Promise.all([seedDemo(), seedDemo()]);
  const views = await getRecipeViews({ includeInbox: true });
  const first = views.length;
  expect(first).toBeGreaterThan(0);
  expect(new Set(views.map((v) => v.recipe.title)).size).toBe(first);
  await seedDemo();
  expect((await getRecipeViews({ includeInbox: true })).length).toBe(first);
});
