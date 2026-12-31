import { describe, expect, test } from 'bun:test';

import rawRecipes from '@/data/generated/recipes.json';
import {
  recipeUnlock,
  recipesUnlockedBy,
  unlockSentence,
  unlockText,
  type RecipeUnlockSource,
} from '@/lib/recipe-unlocks';

const mouse = (type: string, name: string) => ({ kind: 'mouse', id: 1, type, name });
const gear = (kind: string, type: string, name: string) => ({ kind, id: 1, type, name });

const recipe = (minimum: number, tasks: RecipeUnlockSource['unlock']['tasks']): RecipeUnlockSource => ({
  type: 'test',
  name: 'Test',
  unlock: { minimum, tasks },
});

const sentence = (minimum: number, tasks: RecipeUnlockSource['unlock']['tasks']) => {
  const parts = unlockSentence(recipe(minimum, tasks));
  return parts && unlockText(parts);
};

describe('unlockSentence', () => {
  test('catching a mouse, linked to its page', () => {
    const parts = unlockSentence(
      recipe(1, [{ mode: 'catch', number: 1, requirements: [mouse('keepers_assistant', "Keeper's Assistant Mouse")] }]),
    );
    expect(parts).toEqual([
      'Unlocks after you catch ',
      { text: "Keeper's Assistant Mouse", href: '/mice/keepers-assistant' },
      '.',
    ]);
  });

  test('catching a mouse more than once', () => {
    expect(sentence(1, [{ mode: 'catch', number: 3, requirements: [mouse('archer', 'Archer Mouse')] }])).toBe(
      'Unlocks after you catch Archer Mouse 3 times.',
    );
  });

  test('catching any mouse with an item armed', () => {
    expect(
      sentence(1, [
        { mode: 'catch', number: 1, requirements: [gear('weapon', 'digby_drillbot_weapon', 'Digby DrillBot')] },
      ]),
    ).toBe('Unlocks after you catch a mouse with Digby DrillBot armed.');
  });

  test('catching one mouse with an item armed', () => {
    expect(
      sentence(1, [
        {
          mode: 'catch',
          number: 1,
          requirements: [
            mouse('mutant_ninja', 'Mutant Ninja Mouse'),
            gear('base', 'refined_pollutinum_base', 'Refined Pollutinum Base'),
          ],
        },
      ]),
    ).toBe('Unlocks after you catch Mutant Ninja Mouse with Refined Pollutinum Base armed.');
  });

  test('any one of several mice, with an Oxford comma', () => {
    expect(
      sentence(
        1,
        ['Elub Lich Mouse', 'Nerg Lich Mouse', 'Derr Lich Mouse'].map((name) => ({
          mode: 'catch',
          number: 1,
          requirements: [mouse(name, name)],
        })),
      ),
    ).toBe('Unlocks after you catch Elub Lich Mouse, Nerg Lich Mouse, or Derr Lich Mouse.');
  });

  test('every one of several mice, several times each', () => {
    expect(
      sentence(
        2,
        ['Glazy Mouse', 'White Mouse'].map((name) => ({ mode: 'catch', number: 3, requirements: [mouse(name, name)] })),
      ),
    ).toBe('Unlocks after you catch Glazy Mouse and White Mouse 3 times each.');
  });

  test('loot, stale bait, and getting an item', () => {
    expect(
      sentence(1, [
        { mode: 'lootdrop', number: 1, requirements: [gear('loot', 'rift_cherries_crafting_item', 'Rift Cherries')] },
      ]),
    ).toBe('Unlocks after you get Rift Cherries as loot.');
    expect(sentence(1, [{ mode: 'baitstale', number: 1, requirements: [gear('bait', 'any', 'Any')] }])).toBe(
      'Unlocks after you let your cheese go stale.',
    );
    expect(
      sentence(1, [{ mode: 'add_item', number: 1, requirements: [gear('add_item', 'chunk', 'Magnetic Charm Chunk')] }]),
    ).toBe('Unlocks after you get Magnetic Charm Chunk.');
  });

  test('some but not all of several tasks', () => {
    expect(
      sentence(
        2,
        ['Glazy Mouse', 'White Mouse', 'Grey Mouse'].map((name) => ({
          mode: 'catch',
          number: 1,
          requirements: [mouse(name, name)],
        })),
      ),
    ).toBe('Unlocks after you do 2 of these: catch Glazy Mouse, catch White Mouse, and catch Grey Mouse.');
  });

  test('nothing for a recipe that starts unlocked, or a task it does not know', () => {
    expect(unlockSentence(recipe(0, []))).toBeNull();
    expect(unlockSentence(recipe(1, [{ mode: 'dance', number: 1, requirements: [] }]))).toBeNull();
  });
});

describe('the real recipes', () => {
  test("Ancient Cheese unlocks after you catch Keeper's Assistant Mouse", () => {
    expect(unlockText(recipeUnlock('ancient_cheese_3_pieces')!)).toBe(
      "Unlocks after you catch Keeper's Assistant Mouse.",
    );
  });

  test('every recipe with an unlock in the game data gets a sentence', () => {
    for (const entry of rawRecipes as RecipeUnlockSource[]) {
      if (entry.unlock.minimum) expect(unlockSentence(entry)).not.toBeNull();
    }
  });

  test('a catch with the RhinoBot armed unlocks the Icy RhinoBot', () => {
    expect(recipesUnlockedBy('rhinobot_weapon').map((entry) => entry.name)).toContain('Icy RhinoBot');
  });

  test('a mouse named in a task does not count as an armed item', () => {
    expect(recipesUnlockedBy('keepers_assistant')).toEqual([]);
  });
});
