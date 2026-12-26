import { getItemSources, listings } from '@/lib/item-sources';
import { cheeseHunts } from '@/lib/cheese-hunts';
import { setupFromParams, pickerStage } from '@/lib/catch-rate/options';
import { test, expect } from 'bun:test';
import raw from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { parseCamp } from '@/lib/catch-rate/camp';
import { planFromLink } from '@/lib/result-export';
import { findRecipes, materials, type Recipe } from '@/lib/crafting';
import recipes from '@/data/generated/recipes.json';
import items from '@/data/generated/game-items-search.json';
import shops from '@/data/generated/shops.json';
const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const camp = {
  format: 'mouse.rip/camp/1',
  setup: {
    location: 'fort_rox',
    stage: 'Midnight',
    weapon: 'dark_magic_mirror_weapon',
    base: 'clockwork_base',
    cheese: 'crescent_cheese',
    charm: '',
    goldenShield: true,
  },
};
test('camp data is filtered to recognized items and settings', () => {
  const result = parseCamp(
    JSON.stringify({
      ...camp,
      owned: {
        weapons: [camp.setup.weapon, camp.setup.weapon, 'unknown'],
        bases: [camp.setup.base],
        charms: ['nonsense'],
      },
    }),
    catalog,
  );
  expect(result?.owned).toEqual({ weapons: [camp.setup.weapon], bases: [camp.setup.base], charms: [] });
  expect(result?.setup).toMatchObject(camp.setup);
  expect(result?.adjusted).toBe(false);
  expect(
    parseCamp(JSON.stringify({ ...camp, setup: { ...camp.setup, location: 'nowhere' } }), catalog),
  ).toBeUndefined();
  expect(parseCamp('invalid', catalog)).toBeUndefined();
  expect(parseCamp(JSON.stringify({ ...camp, setup: { ...camp.setup, stage: 'unknown' } }), catalog)?.adjusted).toBe(
    true,
  );
});
test('plan links reject broken or oversized plans', () => {
  const parse = (value: unknown) => (typeof value === 'number' ? value : undefined);
  expect(planFromLink('?plan=17', parse)).toBe(17);
  expect(planFromLink('?plan=[]', parse)).toBeUndefined();
  expect(planFromLink('?plan=%7B', parse)).toBeUndefined();
  expect(planFromLink('?plan=' + '1'.repeat(12001), parse)).toBeUndefined();
});
test('crafting search distinguishes what a recipe makes from what it uses', () => {
  const available = recipes.filter((item) => item.ingredients?.length) as Recipe[];
  const matches = findRecipes(available, 'Est Essence');
  expect(matches[0].recipe.result.name).toBe('Est Essence');
  expect(matches.find(({ recipe }) => recipe.name === 'Fel Essence')?.detail).toBe('Uses Est Essence');
  expect(findRecipes(available, 'ss huntington').find(({ recipe }) => recipe.name === 'Christened Ship')?.detail).toBe(
    'Makes S.S. Huntington IV',
  );
  expect(findRecipes(available, 'balacks lantern')[0].recipe.name).toBe("Balack's Lantern");
});
test('each full recipe name opens its own ingredients before partial matches', () => {
  const available = recipes.filter((item) => item.ingredients?.length) as Recipe[];
  const misses = available.filter((recipe) => findRecipes(available, recipe.name)[0]?.recipe !== recipe);
  expect(misses.map((recipe) => recipe.name)).toEqual([]);
});

test('the crafting guide rounds up complete batches and links catalog items', () => {
  const known = new Set(items.map((item) => item.type));
  const available = recipes.filter((item) => item.ingredients?.length) as Recipe[];
  const result = materials(
    available.find((item) => item.type === 'ancient_cheese_6_pieces')!,
    100,
    available,
    false,
  );
  expect(result.batches).toBe(17);
  expect(result.output).toBe(102);
  expect(result.parts.find((item) => item.type === 'ionized_salt_craft_item')?.quantity).toBe(102);
  expect(
    available.flatMap((recipe) => [recipe.result, ...recipe.ingredients]).filter((item) => !known.has(item.type)),
  ).toEqual([]);
  expect(
    shops
      .flatMap((shop) => shop.items)
      .filter((row) => ['weapon', 'base'].includes(row.category) && !known.has(row.type)),
  ).toEqual([]);
});
test('crafting expands unambiguous recipes and combines shared ingredients', () => {
  const part = (type: string, quantity = 1) => ({ type, name: type, quantity });
  const base = { ...part('base', 2), result: part('base'), ingredients: [part('wood', 3)], ingredient_source: 'game' };
  const kit = {
    ...part('kit'),
    result: part('kit'),
    ingredients: [part('base', 3), part('wood', 2)],
    ingredient_source: 'game',
  };
  expect(materials(kit, 1, [kit, base], true).parts).toEqual([part('wood', 8)]);
  const extra = { ...part('extra'), result: part('extra'), ingredients: [part('base')], ingredient_source: 'game' };
  const shared = { ...kit, ingredients: [...kit.ingredients, part('extra')] };
  expect(materials(shared, 1, [shared, extra, base], true).parts).toEqual([part('wood', 8)]);
  expect(materials(kit, 1, [kit, base, base], true).parts).toEqual(kit.ingredients);
});

test('item sources link to real items and separate costs from unlocks', () => {
  const known = new Set(items.map((item) => item.type));
  const missing = listings
    .flatMap((row) => [row, ...row.item_costs, ...row.requirements])
    .filter((item) => !known.has(item.type));
  expect(missing).toEqual([]);
  const charm = getItemSources('power_trinket').shops.find((row) => row.requirements.length);
  expect(charm?.requirement).toContain('Charm Conduit');
  expect(charm?.price).not.toContain('Charm Conduit');
  expect(getItemSources('ancient_cheese').recipes.some((r) => r.quantity === 6)).toBe(true);
  expect(getItemSources('stale_cheese_craft_item').ingredientFor.some((r) => r.result.type === 'ancient_cheese')).toBe(
    true,
  );
});

test('each bait link selects a real population, including charm-only hunts', () => {
  const invalid: string[] = [];
  for (const cheese of raw.cheeses) {
    for (const hunt of cheeseHunts(cheese.type)) {
      const setup = setupFromParams(new URL(hunt.href, 'https://mouse.rip').searchParams);
      if (
        !catalog.populations.some(
          (p) =>
            p.location === setup.location &&
            pickerStage(p.stage) === setup.stage &&
            p.cheese === cheese.type &&
            p.charm === (setup.charm || '-'),
        )
      )
        invalid.push(hunt.href);
    }
  }
  expect(invalid).toEqual([]);
});

test('a choice changes only the intermediate and handles cycles and extra output', () => {
  const part = (type: string, quantity = 1) => ({ type, name: type, quantity });
  const recipe = (type: string, to: string, ingredients: ReturnType<typeof part>[], quantity = 1): Recipe => ({
    type,
    name: type,
    ingredients,
    quantity,
    result: part(to),
    ingredient_source: 'game',
  });
  const a = recipe('a', 'plank', [part('log')], 3);
  const b = recipe('b', 'plank', [part('scrap', 2)]);
  const bridge = recipe('bridge', 'bridge', [part('plank', 2)]);
  const kit = recipe('kit', 'kit', [part('plank'), part('bridge')]);
  const available = [a, b, bridge, kit];
  const choose = (id: string) => materials(kit, 1, available, true, { plank: id });
  expect(choose('a').parts).toEqual([part('log')]);
  expect(choose('a').tree[1].children[0].batches).toBe(0);
  expect(choose('b').parts).toEqual([part('scrap', 6)]);
  expect(choose('').parts).toEqual([part('plank', 3)]);
  expect(materials(kit, 1, [kit, bridge, a], true, { plank: '' }).parts).toEqual([part('plank', 3)]);
  const cycle = recipe('cycle', 'plank', [part('kit')]);
  expect(materials(kit, 1, [kit, bridge, cycle], true).parts).toEqual([part('kit', 3)]);
});
