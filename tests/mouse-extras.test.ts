import { expect, test } from 'bun:test';
import recipes from '@/data/generated/recipes.json';
import {
  adventureTypesFor,
  onSiteGuidesFor,
  powerRank,
  recipeUnlocksFor,
  type UnlockingRecipe,
} from '@/lib/mouse-extras';

const mouse = (type: string, name: string) => ({ kind: 'mouse', type, name });
type Tasks = NonNullable<UnlockingRecipe['unlock']>['tasks'];
const recipe = (name: string, result: string, minimum: number, ...tasks: Tasks): UnlockingRecipe => ({
  name,
  result: { type: result.toLowerCase().replaceAll(' ', '_'), name: result },
  unlock: { minimum, tasks },
});
const catchTask = (number: number, ...requirements: { kind: string; type?: string; name: string }[]) => ({
  mode: 'catch',
  number,
  requirements,
});

test('a single plain catch needs no explanation, and recipes for the same result share an entry', () => {
  const list = [
    recipe(
      'Ancient Cheese (3 pieces)',
      'Ancient Cheese',
      1,
      catchTask(1, mouse('keepers_assistant', "Keeper's Assistant Mouse")),
    ),
    recipe(
      'Ancient Cheese (6 pieces)',
      'Ancient Cheese',
      1,
      catchTask(1, mouse('keepers_assistant', "Keeper's Assistant Mouse")),
    ),
    recipe('Other', 'Other Cheese', 1, catchTask(1, mouse('someone_else', 'Someone Else'))),
  ];
  expect(recipeUnlocksFor('keepers_assistant', list)).toEqual([
    {
      result: { type: 'ancient_cheese', name: 'Ancient Cheese' },
      recipes: ['Ancient Cheese (3 pieces)', 'Ancient Cheese (6 pieces)'],
      detail: undefined,
    },
  ]);
  expect(recipeUnlocksFor('nobody', list)).toEqual([]);
});

test('the detail names repeat catches, armed gear, and the other mice the unlock asks for', () => {
  const guardian = catchTask(1, mouse('guardian', 'Guardian Mouse'));
  const defender = catchTask(1, mouse('defender', 'Defender Mouse'));
  const list = [
    recipe('Charm', 'Charm', 1, catchTask(5, mouse('acolyte', 'Acolyte Mouse'))),
    recipe(
      'Rebuild',
      'Trap',
      1,
      catchTask(1, mouse('acolyte', 'Acolyte Mouse'), { kind: 'weapon', name: 'Endless Labyrinth Trap' }),
    ),
    recipe('Both', 'Havarti', 2, guardian, catchTask(1, mouse('acolyte', 'Acolyte Mouse'))),
    recipe('Either', 'Stilton', 1, catchTask(1, mouse('acolyte', 'Acolyte Mouse')), guardian, defender),
    recipe('Two of three', 'Gouda', 2, catchTask(3, mouse('acolyte', 'Acolyte Mouse')), guardian, defender),
  ];
  const details = Object.fromEntries(
    recipeUnlocksFor('acolyte', list).map((entry) => [entry.result.name, entry.detail]),
  );
  expect(details).toEqual({
    Charm: 'Catch it 5 times',
    Trap: 'Catch it with Endless Labyrinth Trap armed',
    Havarti: 'Catch it and Guardian Mouse',
    Stilton: 'Catch it, Guardian Mouse, or Defender Mouse',
    Gouda: 'Catch any 2 of these: it 3 times, Guardian Mouse, and Defender Mouse',
  });
});

test("the game's recipes name 104 mice, and Keeper's Assistant unlocks Ancient Cheese", () => {
  const named = new Set(
    recipes.flatMap((entry) =>
      entry.unlock.tasks.flatMap((task) =>
        task.mode === 'catch' ? task.requirements.filter((r) => r.kind === 'mouse').map((r) => r.type) : [],
      ),
    ),
  );
  expect(named.size).toBeGreaterThanOrEqual(100);
  const withUnlocks = [...named].filter((type) => type && recipeUnlocksFor(type).length > 0);
  expect(withUnlocks).toHaveLength(named.size);
  expect(recipeUnlocksFor('keepers_assistant').map((entry) => entry.result.type)).toContain('ancient_cheese');
});

test('adventures are found by the mice they name', () => {
  expect(adventureTypesFor('acolyte')).toEqual(['catch_acolyte_adv']);
  expect(adventureTypesFor('glazed')).toEqual([]);
  expect(adventureTypesFor('a', { one: { areas: [], mice: [{ type: 'a' }] }, two: { areas: [] } })).toEqual(['one']);
});

test('power ranks strongest first, with ties sharing a rank', () => {
  const mice = [
    { type: 'a', power: 100 },
    { type: 'b', power: 5000 },
    { type: 'c', power: 100 },
    { type: 'd', power: 1 },
  ];
  expect(powerRank(mice, 'b')).toEqual({ power: 5000, rank: 1, total: 4 });
  expect(powerRank(mice, 'a')).toEqual({ power: 100, rank: 2, total: 4 });
  expect(powerRank(mice, 'c')).toEqual({ power: 100, rank: 2, total: 4 });
  expect(powerRank(mice, 'd')).toEqual({ power: 1, rank: 4, total: 4 });
  expect(powerRank(mice, 'missing')).toBeUndefined();
});

test("a location's own guides and calculators, and none for a place with no page", () => {
  const fortRox = onSiteGuidesFor('Fort Rox');
  expect(fortRox.slug).toBe('fort-rox');
  expect(fortRox.resources.map((resource) => resource.url).sort()).toEqual([
    '/fort-rox-calculator',
    '/guides/fort-rox',
  ]);
  // Valour Rift's guides, but nothing written for every location or for the whole game.
  const urls = onSiteGuidesFor('Valour Rift').resources.map((resource) => resource.url);
  expect(urls).toContain('/valour-rift-floors');
  expect(urls).toContain('/guides/valour-rift');
  expect(urls.every((url) => url.startsWith('/') && url !== '/minlucks')).toBe(true);
  expect(onSiteGuidesFor('Meadow').resources).toEqual([]);
  expect(onSiteGuidesFor('Nowhere')).toEqual({ slug: undefined, resources: [] });
});
