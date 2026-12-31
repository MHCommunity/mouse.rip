import { describe, expect, test } from 'bun:test';

import potionsFile from '@/data/generated/potions.json';
import recipesFile from '@/data/generated/recipes.json';
import shopsFile from '@/data/generated/shops.json';
import itemsFile from '@/data/generated/game-items-search.json';
import titlesFile from '@/data/generated/titles.json';
import {
  bestRoutes,
  buildEconomyData,
  cheapestCosts,
  costTotals,
  costTree,
  inSuperBrie,
  priceableBaits,
  routeLabel,
} from '@/lib/economy-cheese-cost';
import { readMarketSnapshot } from '@/lib/economy-market';
import { readCostQuery, writeCostQuery } from '@/app/cheese-cost-calculator/query';

const titles = [
  { id: 'novice', name: 'Novice', order: 1 },
  { id: 'hero', name: 'Hero', order: 9 },
  { id: 'knight', name: 'Knight', order: 10 },
];

const items = [
  { id: 1, type: 'cheddar_cheese', name: 'Cheddar Cheese', classification: 'bait' },
  { id: 2, type: 'brie_cheese', name: 'Brie Cheese', classification: 'bait', tradable: true },
  { id: 3, type: 'milk_crafting_item', name: 'Milk', classification: 'crafting_item', tradable: true },
  { id: 4, type: 'salt_craft_item', name: 'Salt', classification: 'crafting_item' },
  { id: 5, type: 'curd_crafting_item', name: 'Curd', classification: 'crafting_item' },
  { id: 6, type: 'fancy_cheese', name: 'Fancy Cheese', classification: 'bait', tradable: true },
  { id: 7, type: 'brie_potion', name: 'Brie Potion', classification: 'potion' },
  { id: 8, type: 'fancy_pack_convertible', name: '2-Pack of Fancy Cheese', classification: 'convertible' },
  { id: 9, type: 'unused_crafting_item', name: 'Unused', classification: 'crafting_item' },
  { id: 114, type: 'super_brie_cheese', name: 'SUPER|brie+', classification: 'bait', tradable: true },
];

const shops = [
  {
    id: 'meadow',
    name: 'Meadow',
    items: [
      { type: 'cheddar_cheese', name: 'Cheddar Cheese', category: 'bait', gold_cost: 10, item_costs: [] },
      { type: 'brie_cheese', name: 'Brie Cheese', category: 'bait', gold_cost: 200, item_costs: [] },
      { type: 'salt_craft_item', name: 'Salt', category: 'crafting_item', gold_cost: 5, item_costs: [] },
      {
        type: 'fancy_pack_convertible',
        name: '2-Pack of Fancy Cheese',
        category: 'bait',
        gold_cost: 1000,
        item_costs: [{ type: 'curd_crafting_item', name: 'Curd', quantity: 1 }],
      },
    ],
  },
  {
    id: 'ronza',
    name: "Ronza's Traveling Shoppe",
    items: [{ type: 'brie_cheese', name: 'Brie Cheese', category: 'bait', gold_cost: 1, item_costs: [] }],
  },
];

const recipes = [
  {
    type: 'fancy_cheese_recipe',
    name: 'Fancy Cheese (3 pieces)',
    status: 'active',
    result: { type: 'fancy_cheese' },
    quantity: 3,
    ingredients: [
      { type: 'milk_crafting_item', quantity: 2 },
      { type: 'salt_craft_item', quantity: 3 },
    ],
  },
];

const potions = [
  {
    type: 'brie_potion',
    recipes: [
      {
        input: { type: 'cheddar_cheese', quantity: 10 },
        output: { type: 'brie_cheese', quantity: 10 },
        gold_cost: 150,
        title_required: 'novice',
      },
      {
        input: { type: 'cheddar_cheese', quantity: 20 },
        output: { type: 'brie_cheese', quantity: 20 },
        gold_cost: 150,
        title_required: 'knight',
      },
    ],
  },
];

const data = buildEconomyData({ shops, recipes, potions, items, titles, open: (name) => !name.startsWith('Ronza') });

describe('buildEconomyData', () => {
  test('keeps baits and what they are made from, and nothing else', () => {
    expect(Object.keys(data.items).sort()).toEqual(
      [
        'brie_cheese',
        'brie_potion',
        'cheddar_cheese',
        'curd_crafting_item',
        'fancy_cheese',
        'milk_crafting_item',
        'salt_craft_item',
        'super_brie_cheese',
      ].sort(),
    );
    expect(data.titles.map((title) => title.id)).toEqual(['novice', 'hero', 'knight']);
  });

  test('a pack counts for its contents, and closed shops are left out', () => {
    const fancy = data.routes.fancy_cheese.find((route) => route.kind === 'shop');
    expect(fancy).toMatchObject({ yield: 2, gold: 1000, pack: '2-Pack of Fancy Cheese' });
    expect(data.routes.brie_cheese.filter((route) => route.kind === 'shop').map((route) => route.gold)).toEqual([200]);
  });

  test('a potion brew uses up the potion as well as the cheese that goes in', () => {
    const brew = data.routes.brie_cheese.find((route) => route.kind === 'potion')!;
    expect(brew.parts).toEqual([
      { type: 'brie_potion', quantity: 1 },
      { type: 'cheddar_cheese', quantity: 10 },
    ]);
    expect(routeLabel(brew, data)).toBe('Use Brie Potion on 10 Cheddar Cheese');
    expect(
      routeLabel(
        data.routes.brie_cheese.find((route) => route.kind === 'potion' && route.yield === 20)!,
        data,
      ),
    ).toBe('Use Brie Potion on 20 Cheddar Cheese (Knight and up)');
  });
});

describe('cheapestCosts', () => {
  test('with shop prices only, a route through a farmed potion loses to buying from a shop', () => {
    const costs = cheapestCosts(data);
    // The potion brew is 25 gold a piece, but the potion has no gold price.
    expect(costs.get('brie_cheese')).toMatchObject({ gold: 200, source: { kind: 'route', route: { kind: 'shop' } } });
    expect(costs.get('curd_crafting_item')).toMatchObject({ gold: 0, source: { kind: 'farmed' } });
  });

  test('marking a farmed item free lets its route win on gold', () => {
    const costs = cheapestCosts(data, { free: new Set(['brie_potion']) });
    // (150 + 20 × 10) / 20 at the best brew, with any title.
    expect(costs.get('brie_cheese')?.gold).toBeCloseTo(17.5);
    expect(cheapestCosts(data, { free: new Set(['brie_potion']), title: 'hero' }).get('brie_cheese')?.gold).toBeCloseTo(
      25,
    );
    expect(cheapestCosts(data, { free: new Set(['brie_cheese']) }).get('brie_cheese')).toMatchObject({
      gold: 0,
      source: { kind: 'free' },
    });
  });

  test('prices each ingredient the cheapest way, through the whole chain', () => {
    const prices = new Map([
      [3, 40], // Milk
      [6, 90], // Fancy Cheese on the Marketplace
    ]);
    const costs = cheapestCosts(data, { prices });
    // (2 Milk × 40 + 3 Salt × 5) / 3 pieces = 31.67, cheaper than 90 at the Marketplace and the pack's farmed Curd.
    expect(costs.get('fancy_cheese')?.gold).toBeCloseTo(95 / 3);
    expect(costs.get('fancy_cheese')?.source).toMatchObject({ kind: 'route', route: { kind: 'recipe' } });

    const tree = costTree('fancy_cheese', 6, costs);
    expect(tree.gold).toBeCloseTo(190);
    expect(tree.children.map((child) => [child.type, child.quantity, child.source.kind])).toEqual([
      ['milk_crafting_item', 4, 'market'],
      ['salt_craft_item', 6, 'route'],
    ]);
    const totals = costTotals(tree);
    expect(totals.bought).toEqual([
      { type: 'milk_crafting_item', quantity: 4, gold: 160, source: 'market' },
      { type: 'salt_craft_item', quantity: 6, gold: 30, source: 'shop' },
    ]);
    expect(totals.farmed).toEqual([]);
  });

  test('the Marketplace wins when it is cheaper than making it', () => {
    const costs = cheapestCosts(data, {
      prices: new Map([
        [3, 400],
        [6, 90],
      ]),
    });
    expect(costs.get('fancy_cheese')).toMatchObject({ gold: 90, source: { kind: 'market' } });
  });

  test('a route through a farmed item still prices what it can, and lists the farmed part', () => {
    const only = buildEconomyData({
      shops,
      recipes: [],
      potions: [],
      items: items.map((item) => (item.type === 'fancy_cheese' ? { ...item, tradable: false } : item)),
      titles,
    });
    const costs = cheapestCosts(only);
    expect(costs.get('fancy_cheese')).toMatchObject({ gold: 500, farmed: 1 });
    const totals = costTotals(costTree('fancy_cheese', 4, costs));
    expect(totals.farmed).toEqual([{ type: 'curd_crafting_item', quantity: 2 }]);
    expect(totals.shopGold).toBe(2000);
  });

  test('converts gold to SUPER|brie+ at its Marketplace price', () => {
    expect(inSuperBrie(31_270, data, new Map([[114, 15_635]]))).toBe(2);
    expect(inSuperBrie(100, data, null)).toBeUndefined();
  });

  test('lists one brew per potion and input, the biggest the title allows', () => {
    expect(bestRoutes(data, 'brie_cheese').map((route) => route.yield)).toEqual([1, 20]);
    expect(bestRoutes(data, 'brie_cheese', 'hero').map((route) => route.yield)).toEqual([1, 10]);
  });
});

describe('with the game data', () => {
  const real = buildEconomyData({
    shops: shopsFile,
    recipes: recipesFile,
    potions: potionsFile,
    items: itemsFile,
    titles: titlesFile,
  } as never);

  test('every bait with a way to make it has a cost', () => {
    const costs = cheapestCosts(real);
    const baits = priceableBaits(real);
    expect(baits.length).toBeGreaterThan(100);
    for (const bait of baits) {
      const cost = costs.get(bait.type)!;
      expect(Number.isFinite(cost.gold)).toBe(true);
      expect(cost.gold).toBeGreaterThanOrEqual(0);
    }
    // Shop cheese costs what the shop charges.
    expect(costs.get('gouda_cheese')).toMatchObject({ gold: 600, source: { kind: 'route' } });
    expect(costs.get('brie_string_cheese')?.gold).toBe(1600);
  });

  test('a SUPER|brie+ price makes SUPER|brie+ itself cost one SUPER|brie+', () => {
    const sb = real.items.super_brie_cheese;
    const prices = new Map([[sb.id, 15_000]]);
    const costs = cheapestCosts(real, { prices });
    expect(costs.get('super_brie_cheese')).toMatchObject({ gold: 15_000, source: { kind: 'market' } });
    expect(inSuperBrie(costs.get('super_brie_cheese')!.gold, real, prices)).toBe(1);
  });
});

describe('Markethunt prices', () => {
  const now = Date.parse('2026-12-30T12:00Z');
  test('keeps current prices for items tradable now, and Gold at one gold', () => {
    const snapshot = readMarketSnapshot(
      [
        {
          item_info: { item_id: 114, currently_tradeable: true },
          latest_market_data: { date: '2026-12-30', price: 15635 },
        },
        {
          item_info: { item_id: 186, currently_tradeable: false },
          latest_market_data: { date: '2026-12-30', price: 5 },
        },
        { item_info: { item_id: 99, currently_tradeable: true }, latest_market_data: { date: '2022-01-01', price: 5 } },
        {
          item_info: { item_id: 98, currently_tradeable: true },
          latest_market_data: { date: '2026-12-29', price: -1 },
        },
        null,
      ],
      now,
    );
    expect([...snapshot.prices]).toEqual([
      [431, 1],
      [114, 15635],
    ]);
    expect(snapshot.date).toBe('2026-12-30');
  });

  test('an answer with no prices is an error, so it is tried again', () => {
    expect(() => readMarketSnapshot([], now)).toThrow();
    expect(() => readMarketSnapshot({}, now)).toThrow();
  });
});

describe('the calculator address', () => {
  test('reads known names only and writes defaults out', () => {
    const query = readCostQuery(
      new URLSearchParams('cheese=fancy_cheese&quantity=12&title=hero&free=brie_potion,nope,brie_potion'),
      data,
    );
    expect(query).toEqual({ cheese: 'fancy_cheese', quantity: '12', title: 'hero', free: ['brie_potion'] });
    expect(writeCostQuery(query).toString()).toBe('cheese=fancy_cheese&quantity=12&title=hero&free=brie_potion');
    expect(readCostQuery(new URLSearchParams('cheese=nope&quantity=abc&title=emperor'), data)).toMatchObject({
      quantity: '1',
      title: '',
    });
  });
});
