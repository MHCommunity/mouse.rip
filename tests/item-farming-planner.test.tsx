/**
 * The item farming planner: expected drops a hunt, hunts and cheese for a goal, the spots it ranks with a trap, its
 * address, and the drop table it builds for an item from the game data.
 */
import { describe, expect, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import rawCatchRate from '@/data/generated/catch-rate.json';
import { buildCatalog, type Catalog, type Population, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import {
  DEFAULT_QUANTITY,
  MAX_QUANTITY,
  bestPerLocation,
  cheeseNeeded,
  dropsPerCatch,
  estimatorHref,
  expectedDrops,
  formatPerHunt,
  huntsNeeded,
  plannerFromParams,
  plannerToParams,
  quantityFrom,
  rankSpots,
  type FarmDrop,
} from '@/lib/item-farming-plan';
import { farmDrops, farmableItems, farmingData } from '@/lib/item-farming';
import { itemFarmingPlannerMarkdown, ITEM_FARMING_EXAMPLE } from '@/lib/item-farming-markdown';
import { OtherWays, Results } from '@/app/item-farming-planner/planner';

const real = buildCatalog(rawCatchRate as unknown as RawCatchRateData);

const manual = (power: number, luck: number, powerType = 'arcane'): Setup => ({
  ...EMPTY_SETUP,
  manual: { powerType, power, luck, attraction: 0 },
});

describe('expected drops a hunt', () => {
  test('is attraction × catch rate × drop chance × quantity, summed over the mice', () => {
    expect(dropsPerCatch(0.25, 2)).toBe(0.5);
    expect(expectedDrops([{ attraction: 0.5, catchRate: 0.8, chance: 0.25, quantity: 2 }])).toBeCloseTo(0.2, 10);
    expect(
      expectedDrops([
        { attraction: 0.5, catchRate: 0.8, chance: 0.25, quantity: 2 },
        { attraction: 0.3, catchRate: 1, chance: 1, quantity: 1 },
      ]),
    ).toBeCloseTo(0.5, 10);
    expect(expectedDrops([])).toBe(0);
    // A mouse the trap can't catch brings nothing in.
    expect(expectedDrops([{ attraction: 0.9, catchRate: 0, chance: 1, quantity: 3 }])).toBe(0);
  });

  test('hunts round up, and a spot that never drops it never gets there', () => {
    expect(huntsNeeded(20, 0.2)).toBe(100);
    expect(huntsNeeded(20, 0.3)).toBe(67);
    expect(huntsNeeded(20, 0)).toBe(Infinity);
    expect(huntsNeeded(0, 0.5)).toBe(0);
  });

  test('cheese is a piece for each hunt that attracts a mouse', () => {
    expect(cheeseNeeded(100, 0.9)).toBe(90);
    expect(cheeseNeeded(100, 1)).toBe(100);
    expect(cheeseNeeded(3, 0.5)).toBe(2);
    expect(cheeseNeeded(Infinity, 0.5)).toBe(Infinity);
    expect(cheeseNeeded(10, 1.2)).toBe(10);
  });

  test('figures read to three significant figures, whole from 10', () => {
    expect(formatPerHunt(0.63654)).toBe('0.637');
    expect(formatPerHunt(2.4)).toBe('2.4');
    expect(formatPerHunt(1)).toBe('1');
    expect(formatPerHunt(12.6)).toBe('13');
    expect(formatPerHunt(1234.4)).toBe('1,234');
    expect(formatPerHunt(0.00012345)).toBe('0.000123');
  });
});

const population = (
  location: string,
  stage: string,
  cheese: string,
  charm: string,
  sample: number,
  mice: Record<string, number>,
): Population => ({
  location,
  stage,
  cheese,
  charm,
  source: 'mhct',
  sample,
  mice: Object.entries(mice).map(([type, rate]) => ({ type, rate })),
});

/** The real mice, gear and cheese, with a few populations of our own. */
function catalog(populations: Population[]): Catalog {
  return { ...real, populations };
}

const at = (location: string, chance: number, quantity = 1, catches = 5000) => ({
  location,
  chance,
  quantity,
  catches,
  pooled: false,
});

describe('ranking spots', () => {
  const meadow = [
    population('meadow', '-', 'cheddar_cheese', '-', 5000, { white: 60, brown: 40 }),
    population('meadow', '-', 'brie_cheese', '-', 5000, { white: 30, brown: 70 }),
    population('meadow', '-', 'brie_cheese', 'super_power_trinket', 500, { white: 90, brown: 10 }),
  ];
  const drops: FarmDrop[] = [{ mouse: 'white', name: 'White Mouse', at: [at('meadow', 0.5, 2)] }];
  const trap = manual(5000, 20, 'physical');

  test('match the estimator mouse by mouse', () => {
    const data = catalog(meadow);
    const spots = rankSpots(data, trap, { drops, closed: [] }, { quantity: 10, otherCharms: true });
    // Entered totals already include a charm, so a charm's own sample is left out.
    expect(spots.map((spot) => spot.cheese)).toEqual(['cheddar_cheese', 'brie_cheese']);
    for (const spot of spots) {
      const result = estimate({ ...trap, location: 'meadow', stage: '-', cheese: spot.cheese, charm: '' }, data)!;
      const white = result.mice.find((mouse) => mouse.type === 'white')!;
      const expected = (white.attraction / 100) * white.catchRate * 0.5 * 2;
      expect(spot.perHunt).toBeCloseTo(expected, 10);
      expect(spot.hunts).toBe(Math.ceil(10 / expected));
      expect(spot.cheesePieces).toBe(Math.ceil(spot.hunts * (result.overall.attraction / 100)));
      expect(spot.mice.map((mouse) => mouse.type)).toEqual(['white']);
    }
    expect(spots[0].perHunt).toBeGreaterThan(spots[1].perHunt);
  });

  test('try a charm with its own data only with gear, and only when asked', () => {
    const data = catalog(meadow);
    const gear: Setup = { ...EMPTY_SETUP, weapon: 'high_tension_spring_weapon', base: 'wooden_base' };
    const every = rankSpots(data, gear, { drops, closed: [] }, { quantity: 10, otherCharms: true });
    expect(every.map((spot) => spot.charm)).toContain('super_power_trinket');
    const charmed = every.find((spot) => spot.charm)!;
    expect(charmed.charmName).toBe('Super Power Charm');
    expect(charmed.href).toContain('charm=super_power_trinket');
    const own = rankSpots(data, gear, { drops, closed: [] }, { quantity: 10, otherCharms: false });
    expect(own.map((spot) => spot.charm)).toEqual(['', '']);
  });

  test("the hunter's own charm uses its own sample, ranked once", () => {
    const data = catalog(meadow);
    const gear: Setup = {
      ...EMPTY_SETUP,
      weapon: 'high_tension_spring_weapon',
      base: 'wooden_base',
      charm: 'super_power_trinket',
    };
    const spots = rankSpots(data, gear, { drops, closed: [] }, { quantity: 10, otherCharms: false });
    const brie = spots.filter((spot) => spot.cheese === 'brie_cheese');
    expect(brie).toHaveLength(1);
    expect(brie[0].charm).toBe('super_power_trinket');
    expect(brie[0].sample).toBe(500);
  });

  test('a mouse only counts where its drops were recorded', () => {
    const data = catalog([...meadow, population('town_of_gnawnia', '-', 'cheddar_cheese', '-', 5000, { white: 50 })]);
    const spots = rankSpots(data, trap, { drops, closed: [] }, { quantity: 10, otherCharms: true });
    expect(spots.every((spot) => spot.location === 'meadow')).toBe(true);
  });

  test('small samples go after the rest, and closed event areas go when anywhere else works', () => {
    const data = catalog([
      population('meadow', '-', 'cheddar_cheese', '-', 40, { white: 100 }),
      population('town_of_gnawnia', '-', 'cheddar_cheese', '-', 5000, { white: 10 }),
      population('winter_hunt_grove', '-', 'cheddar_cheese', '-', 5000, { white: 100 }),
    ]);
    const spread: FarmDrop[] = [
      {
        mouse: 'white',
        name: 'White Mouse',
        at: [at('meadow', 0.5), at('town_of_gnawnia', 0.5), at('winter_hunt_grove', 0.5)],
      },
    ];
    const spots = rankSpots(
      data,
      trap,
      { drops: spread, closed: ['winter_hunt_grove'] },
      { quantity: 10, otherCharms: true },
    );
    expect(spots.map((spot) => spot.location)).toEqual(['town_of_gnawnia', 'meadow']);
    expect(spots[1].fewHunts).toBe(true);
    const onlyClosed = rankSpots(
      data,
      trap,
      { drops: [{ ...spread[0], at: [at('winter_hunt_grove', 0.5)] }], closed: ['winter_hunt_grove'] },
      { quantity: 10, otherCharms: true },
    );
    expect(onlyClosed.map((spot) => [spot.location, spot.closed])).toEqual([['winter_hunt_grove', true]]);
    const fewCatches = rankSpots(
      data,
      trap,
      { drops: [{ ...spread[0], at: [at('town_of_gnawnia', 0.5, 1, 12)] }], closed: [] },
      { quantity: 10, otherCharms: true },
    );
    expect(fewCatches[0]).toMatchObject({ fewCatches: true, dropCatches: 12 });
  });

  test('a trap that catches nothing there lists nothing', () => {
    const data = catalog(meadow);
    // Parental power doesn't work on the Meadow's mice.
    expect(
      rankSpots(data, manual(5000, 0, 'parental'), { drops, closed: [] }, { quantity: 1, otherCharms: true }),
    ).toEqual([]);
  });

  test('best per location keeps the first spot and counts the rest', () => {
    const data = catalog(meadow);
    const spots = rankSpots(data, trap, { drops, closed: [] }, { quantity: 10, otherCharms: true });
    expect(bestPerLocation(spots)).toEqual([{ spot: spots[0], others: 1 }]);
  });
});

describe('the address', () => {
  test('round-trips the item, quantity, charms, and trap', () => {
    const state = {
      item: 'ancient-relic-collectible',
      quantity: 25,
      otherCharms: false,
      trap: { ...EMPTY_SETUP, weapon: 'high_tension_spring_weapon', base: 'wooden_base', charm: 'super_power_trinket' },
    };
    const params = plannerToParams(state);
    expect(params.toString()).toBe(
      'item=ancient-relic-collectible&quantity=25&charms=mine&charm=super_power_trinket&weapon=high_tension_spring_weapon&base=wooden_base',
    );
    expect(plannerFromParams(params)).toEqual(state);
  });

  test('leaves out defaults and any place a link names', () => {
    const state = plannerFromParams(
      new URLSearchParams('location=meadow&cheese=brie_cheese&type=arcane&power=100&luck=5'),
    );
    expect(state.trap.location).toBe('');
    expect(state.trap.cheese).toBe('');
    expect(plannerToParams(state).toString()).toBe('type=arcane&power=100&luck=5');
  });

  test('a quantity must be a whole number from 1, and stops at the most', () => {
    expect(quantityFrom(null)).toBe(DEFAULT_QUANTITY);
    expect(quantityFrom('0')).toBe(DEFAULT_QUANTITY);
    expect(quantityFrom('2.5')).toBe(DEFAULT_QUANTITY);
    expect(quantityFrom('abc')).toBe(DEFAULT_QUANTITY);
    expect(quantityFrom('40')).toBe(40);
    expect(quantityFrom('99999999')).toBe(MAX_QUANTITY);
  });

  test('the estimator link carries the spot and the trap', () => {
    const trap = {
      ...EMPTY_SETUP,
      weapon: 'high_tension_spring_weapon',
      base: 'wooden_base',
      charm: 'super_power_trinket',
    };
    const href = estimatorHref(trap, { location: 'meadow', stage: '-', cheese: 'brie_cheese', charm: '' });
    expect(href).toBe(
      '/catch-rate-estimator?location=meadow&cheese=brie_cheese&charm=super_power_trinket&weapon=high_tension_spring_weapon&base=wooden_base',
    );
    expect(estimatorHref(manual(100, 5), { location: 'meadow', stage: '-', cheese: 'brie_cheese', charm: '' })).toBe(
      '/catch-rate-estimator?location=meadow&cheese=brie_cheese&type=arcane&power=100&luck=5&attraction=0',
    );
  });
});

describe('the drop table from the game data', () => {
  const relic = farmingData('ancient-relic-collectible')!;

  test('uses a location’s own rate where its loot table records one', () => {
    const eclipse = relic.drops.find((drop) => drop.mouse === 'eclipse')!;
    expect(eclipse.at).toEqual([
      { location: 'kings_gauntlet', chance: 0.7293, quantity: expect.closeTo(1.0044, 3), catches: 3439, pooled: false },
    ]);
  });

  test('keeps only places where the estimator attracts the mouse', () => {
    const places = new Set(real.populations.flatMap((row) => row.mice.map((mouse) => row.location + '|' + mouse.type)));
    for (const drop of relic.drops)
      for (const spot of drop.at) expect(places.has(spot.location + '|' + drop.mouse)).toBe(true);
    expect(farmDrops(-1)).toEqual([]);
  });

  test('lists items that drop somewhere, by name, and not the rest', () => {
    const items = farmableItems();
    expect(items.length).toBeGreaterThan(500);
    expect(items.map((item) => item.name)).toEqual(
      items.map((item) => item.name).toSorted((a, b) => a.localeCompare(b)),
    );
    expect(items.some((item) => item.slug === 'ancient-relic-collectible')).toBe(true);
    expect(farmingData('not-an-item')).toBeUndefined();
  });

  test('ranks real spots with a real trap', () => {
    const spots = rankSpots(real, manual(20000, 40), relic, { quantity: 20, otherCharms: true });
    expect(spots.length).toBeGreaterThan(5);
    const trusted = spots.filter((spot) => !spot.fewHunts && !spot.fewCatches);
    expect(trusted.map((spot) => spot.perHunt)).toEqual(trusted.map((spot) => spot.perHunt).toSorted((a, b) => b - a));
    for (const spot of spots) expect(spot.hunts).toBe(huntsNeeded(20, spot.perHunt));
  });

  test('other sources come from the item page’s own lists', () => {
    expect(relic.others.potions[0]).toEqual({
      title: 'Novice',
      text: "1 × Brewer's Boon Potion, 5 × Ancient Relic → 10 × Ancient Relic",
    });
    expect(relic.others.convertibles.length).toBeGreaterThan(0);
  });
});

describe('the page and its Markdown', () => {
  const relic = farmingData('ancient-relic-collectible')!;
  const item = { type: relic.item.type, name: relic.item.name };

  test('results show the best spot, the goal, and a link to the estimator', () => {
    const spots = rankSpots(real, manual(20000, 40), relic, { quantity: 20, otherCharms: true });
    const html = renderToStaticMarkup(
      <Results item={item} quantity={20} ready manual spots={spots} loading={false} failed={false} retry={() => {}} />,
    );
    expect(html).toContain('Hunts for 20');
    expect(html).toContain(spots[0].locationName.replaceAll("'", '&#x27;'));
    expect(html).toContain('/catch-rate-estimator?location=');
    expect(html).not.toContain('·');
    const prompt = renderToStaticMarkup(
      <Results
        item={item}
        quantity={20}
        ready={false}
        manual={false}
        loading={false}
        failed={false}
        retry={() => {}}
      />,
    );
    expect(prompt).toContain('Pick a weapon and base to rank where to farm Ancient Relic.');
  });

  test('other ways list the potion and the chests, with a link to every source', () => {
    const html = renderToStaticMarkup(<OtherWays item={item} others={relic.others} />);
    expect(html).toContain('Convert with a potion');
    expect(html).toContain('/items/ancient-relic-collectible#obtain');
  });

  test('the Markdown describes the tool, and answers the example', () => {
    expect(itemFarmingPlannerMarkdown()).toContain(
      '[Run example](/item-farming-planner.md?' + ITEM_FARMING_EXAMPLE + ')',
    );
    const answer = itemFarmingPlannerMarkdown(new URLSearchParams(ITEM_FARMING_EXAMPLE));
    expect(answer).toContain('## Where to farm [Ancient Relic](/items/ancient-relic-collectible)');
    expect(answer).toContain('| Where | Per hunt | Hunts for 20 | Cheese | From |');
    expect(answer).toContain('## Other ways to get it');
    expect(answer).not.toContain('·');
  });
});
