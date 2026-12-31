import { describe, expect, test } from 'bun:test';

import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import { locationRegion, profitSpots, rankSpots, spotProfit, type ProfitLoot } from '@/lib/economy-profit';
import { readProfitQuery, writeProfitQuery } from '@/app/profit-per-hunt/query';

// [type, name, power, effectiveness for each power type (arcane … tactical), points, gold, wisdom]
const mouse = (type: string, gold: number) => [type, type, 100, 0, 0, 0, 0, 0, 100, 0, 0, 0, 10, gold, 1];

const raw: RawCatchRateData = {
  locations: [
    { id: 'meadow', name: 'Meadow' },
    { id: 'tower', name: 'Tower' },
  ],
  stages: ['-', 'Boss', 'Floor'],
  cheeses: [
    { type: 'cheddar_cheese', name: 'Cheddar Cheese' },
    { type: 'gouda_cheese', name: 'Gouda Cheese' },
  ],
  populationCharms: ['-', 'lucky_trinket'],
  // [location, stage, cheese, charm, source, sample, then mouse and rate × 100 pairs]
  populations: [
    [0, 0, 0, 0, 0, 5000, 0, 6000, 1, 4000],
    [0, 0, 0, 1, 0, 300, 2, 10000],
    [1, 1, 1, 0, 0, 800, 3, 10000],
    [1, 2, 1, 0, 1, 0, 0, 5000, 1, 5000],
  ],
  mice: [mouse('alpha', 100), mouse('beta', 50), mouse('gamma', 1000), mouse('boss', 50000)],
  weapons: [['plain_weapon', 'Plain Weapon', 'physical', 10000, 0, 0, 100, 0]],
  bases: [['plain_base', 'Plain Base', '', 0, 0, 0, 0, 0]],
  charms: [['lucky_trinket', 'Lucky Charm', '', 0, 0, 0, 0, 0]],
  groups: {},
};
const catalog = buildCatalog(raw);
const loot: ProfitLoot = { meadow: { alpha: [[500, 2]], beta: [], gamma: [] }, tower: {} };
const trap = { ...EMPTY_SETUP, manual: { powerType: 'physical', power: 10000, luck: 100, attraction: 0 } };
const context = {
  loot,
  prices: new Map([[500, 10]]),
  cheeseGold: (type: string) => (type === 'cheddar_cheese' ? 10 : 200),
};

describe('spotProfit', () => {
  test('adds mouse gold and loot value, then takes off the cheese a hunt uses', () => {
    const result = spotProfit(
      catalog,
      trap,
      { location: 'meadow', stage: '-', cheese: 'cheddar_cheese', empowered: false, charm: '-' },
      context,
    )!;
    // Cheddar attracts a mouse on 70% of hunts, and this trap catches every one.
    expect(result.cheese).toBeCloseTo(0.7);
    expect(result.catches).toBeCloseTo(0.7);
    expect(result.gold).toBeCloseTo(0.7 * (0.6 * 100 + 0.4 * 50));
    expect(result.loot).toBeCloseTo(0.7 * 0.6 * 2 * 10);
    expect(result.cheeseCost).toBeCloseTo(7);
    expect(result.profit).toBeCloseTo(56 + 8.4 - 7);
    expect(result.topLoot).toEqual([{ id: 500, gold: expect.closeTo(8.4) }]);
    expect(result).toMatchObject({ sample: 5000, source: 'mhct', singleMouse: false });
  });

  test('a trap that misses half the time still uses a piece of cheese for each mouse attracted', () => {
    // A catch rate of (E·P + 2L²) / (E·P + M) = (100 + 0) / (100 + 100) = 0.5.
    const weak = { ...EMPTY_SETUP, manual: { powerType: 'physical', power: 100, luck: 0, attraction: 0 } };
    const result = spotProfit(
      catalog,
      weak,
      { location: 'meadow', stage: '-', cheese: 'cheddar_cheese', empowered: false, charm: '-' },
      context,
    )!;
    expect(result.catches).toBeCloseTo(0.35);
    expect(result.cheeseCost).toBeCloseTo(7);
    expect(result.gold).toBeCloseTo(28);
  });

  test('without prices, loot counts as nothing', () => {
    const result = spotProfit(
      catalog,
      trap,
      { location: 'meadow', stage: '-', cheese: 'cheddar_cheese', empowered: false, charm: '-' },
      { ...context, prices: null },
    )!;
    expect(result.loot).toBe(0);
  });
});

describe('rankSpots', () => {
  test('lists every spot, most profitable first, marking one-mouse stages', () => {
    const spots = profitSpots(catalog);
    expect(spots).toHaveLength(3);
    const ranked = rankSpots(catalog, trap, spots, context);
    expect(ranked.map((result) => [result.spot.location, result.spot.stage])).toEqual([
      ['tower', 'Boss'],
      ['meadow', '-'],
      ['tower', 'Floor'],
    ]);
    expect(ranked[0].singleMouse).toBe(true);
    // Gouda attracts on 90% of hunts, and at 200 gold a piece costs more than the 75 gold its mice bring in.
    expect(ranked[2]).toMatchObject({ singleMouse: false, source: 'mh-tools', sample: 0 });
    expect(ranked[2].profit).toBeCloseTo(0.9 * (75 - 200));
  });

  test('a spot for a charm arms it, and the charm appears once', () => {
    const spots = profitSpots(catalog, { charms: true });
    expect(spots.filter((spot) => spot.charm === 'lucky_trinket')).toHaveLength(1);
    const gear = { ...EMPTY_SETUP, weapon: 'plain_weapon', base: 'plain_base', charm: 'lucky_trinket' };
    const ranked = rankSpots(catalog, gear, spots, context);
    const meadow = ranked.filter((result) => result.spot.location === 'meadow');
    // The trap's own charm already picks its population, so its spot isn't listed twice.
    expect(meadow).toHaveLength(1);
    expect(meadow[0].setup.charm).toBe('lucky_trinket');
    expect(meadow[0].gold).toBeCloseTo(0.7 * 1000);
  });

  test('without a trap there is nothing to rank', () => {
    expect(rankSpots(catalog, EMPTY_SETUP, profitSpots(catalog), context)).toEqual([]);
  });
});

test('regions follow the locations directory, with event areas apart', () => {
  expect(locationRegion('Meadow')).toBe('Gnawnia');
  expect(locationRegion('Twisted Garden')).toBe(locationRegion('Living Garden'));
  expect(locationRegion('Ice Fortress')).toBe('Events');
});

test('the ranking address keeps the trap and the filters, not a place', () => {
  const query = readProfitQuery(
    new URLSearchParams(
      'location=meadow&cheese=brie_cheese&type=arcane&power=12000&luck=40&region=Gnawnia&where=meadow&min=1000&charms=1&bosses=1',
    ),
  );
  expect(query.trap).toMatchObject({
    location: '',
    cheese: '',
    manual: { powerType: 'arcane', power: 12000, luck: 40 },
  });
  expect(query).toMatchObject({
    region: 'Gnawnia',
    location: 'meadow',
    minSample: 1000,
    charms: true,
    bosses: true,
    closed: false,
  });
  expect(writeProfitQuery(query).toString()).toBe(
    'type=arcane&power=12000&luck=40&region=Gnawnia&where=meadow&charms=1&bosses=1&min=1000',
  );
  expect(readProfitQuery(new URLSearchParams('min=7')).minSample).toBe(100);
});
