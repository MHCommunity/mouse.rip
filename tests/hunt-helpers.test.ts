import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import plannerJson from '@/data/generated/map-planner.json';
import miceSearch from '@/data/generated/mice-search.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { cheeseWays, commonPriceShops } from '@/lib/cheese-sources';
import { EMPTY_TRAP, isCompleteTrap, setupAt, trapFromQuery, trapToQuery } from '@/lib/hunter-trap';
import {
  buildPlan,
  catchesPerHunt,
  expectedHuntsToClear,
  formatHunts,
  mapHeadings,
  parseMice,
  plannerCatchRates,
  rankSetups,
  type EstimatorIds,
  type PlanMouse,
  type PlannerData,
} from '@/lib/map-plan';
import { MIN_SAMPLE, expectedWisdom, huntsFor, openPlaces, wisdomSpots, type WisdomPlace } from '@/lib/wisdom-spots';
import { wisdomPlaces } from '@/lib/wisdom-places';

const catalog = buildCatalog(raw as unknown as RawCatchRateData);
const everywhere: WisdomPlace[] = catalog.locations.map(({ id, name }) => ({ id, name }));
const trap = trapFromQuery('weapon=tacky_glue_trap_weapon&base=wooden_base');

describe('expectedWisdom', () => {
  test('adds attraction × catch rate × wisdom over the mice', () => {
    expect(
      expectedWisdom([
        { attraction: 0.5, catchRate: 0.8, wisdom: 100 },
        { attraction: 0.25, catchRate: 0.5, wisdom: 40 },
        { attraction: 0.1, catchRate: 0, wisdom: 10_000 },
      ]),
    ).toBeCloseTo(40 + 5);
  });

  test('earns nothing from no mice', () => {
    expect(expectedWisdom([])).toBe(0);
  });
});

describe('huntsFor', () => {
  test('rounds up to whole hunts', () => {
    expect(huntsFor(1000, 300)).toBe(4);
    expect(huntsFor(900, 300)).toBe(3);
  });

  test('has no answer for a hunt that earns nothing', () => {
    expect(huntsFor(1000, 0)).toBeUndefined();
  });
});

describe('openPlaces', () => {
  const titles = ['novice', 'recruit', 'apprentice'];
  const places: WisdomPlace[] = [
    { id: 'meadow', name: 'Meadow', rank: 'novice' },
    { id: 'mountain', name: 'Mountain', rank: 'apprentice' },
    { id: 'winter_hunt_grove', name: 'Cinnamon Hill' },
    { id: 'unknown', name: 'Unknown', rank: 'emperor' },
  ];

  test('keeps places at or below the title, and event areas', () => {
    expect(openPlaces(places, titles, 'recruit').map((place) => place.id)).toEqual(['meadow', 'winter_hunt_grove']);
    expect(openPlaces(places, titles, 'apprentice').map((place) => place.id)).toEqual([
      'meadow',
      'mountain',
      'winter_hunt_grove',
    ]);
  });
});

test('a Novice cannot farm wisdom in Recruit event areas', () => {
  expect(openPlaces(wisdomPlaces(), ['novice', 'recruit'], 'novice').map((p) => p.name)).toEqual(['Meadow']);
});

describe('wisdomSpots', () => {
  const spots = wisdomSpots(catalog, trap, everywhere);

  test('ranks one hunt per location, best first', () => {
    expect(spots.length).toBeGreaterThan(10);
    expect(new Set(spots.map((spot) => spot.place.id)).size).toBe(spots.length);
    for (let i = 1; i < spots.length; i++) {
      const prev = spots[i - 1],
        next = spots[i];
      if (!prev.sample) expect(next.sample).toBe(0);
      if (Boolean(prev.sample) === Boolean(next.sample)) expect(prev.wisdom).toBeGreaterThanOrEqual(next.wisdom);
    }
  });

  test('matches the catch rate estimator’s wisdom per hunt for the same setup', () => {
    for (const spot of spots.slice(0, 15)) {
      const setup = setupAt(trap, {
        location: spot.place.id,
        stage: spot.stage,
        cheese: spot.cheese,
        charm: spot.charm,
      });
      const shown = estimate(setup, catalog);
      expect(shown).toBeDefined();
      expect(spot.wisdom).toBeCloseTo(shown!.perHunt.wisdom, 6);
      expect(spot.catches * 100).toBeCloseTo(shown!.overall.catches, 6);
    }
  });

  test('picks each location’s best hunt', () => {
    const meadow = spots.find((spot) => spot.place.id === 'meadow')!;
    const others = catalog.populations.filter(
      (population) => population.location === 'meadow' && population.charm === '-' && population.sample >= MIN_SAMPLE,
    );
    for (const population of others) {
      const shown = estimate(
        setupAt(trap, { location: 'meadow', stage: population.stage, cheese: population.cheese }),
        catalog,
      );
      expect(meadow.wisdom).toBeGreaterThanOrEqual((shown?.perHunt.wisdom ?? 0) - 1e-9);
    }
  });

  test('leaves out thinly sampled hunts', () => {
    const thin = new Set(
      catalog.populations
        .filter((population) => population.sample > 0 && population.sample < MIN_SAMPLE)
        .map((population) => [population.location, population.stage, population.cheese].join('|')),
    );
    const trusted = new Set(
      catalog.populations
        .filter((population) => population.sample === 0 || population.sample >= MIN_SAMPLE)
        .map((population) => [population.location, population.stage, population.cheese].join('|')),
    );
    for (const spot of spots) {
      const key = [spot.place.id, spot.stage, spot.cheese].join('|');
      if (thin.has(key)) expect(trusted.has(key)).toBe(true);
    }
  });

  test('only ranks the places given', () => {
    const meadow = wisdomSpots(catalog, trap, [{ id: 'meadow', name: 'Meadow' }]);
    expect(meadow.map((spot) => spot.place.id)).toEqual(['meadow']);
  });

  test('a power type the mice ignore earns nothing', () => {
    const none = trapFromQuery('type=parental&power=5000&luck=20');
    expect(wisdomSpots(catalog, none, [{ id: 'meadow', name: 'Meadow' }])).toEqual([]);
  });

  test('leaves out stages with only one mouse, such as bosses, unless asked', () => {
    // Recruits can visit the Great Winter Hunt areas, and the Ice Fortress boss would top the list.
    const titles = ['novice', 'recruit'];
    const open = openPlaces(wisdomPlaces(), titles, 'recruit');
    const starter = trapFromQuery('weapon=500_pound_spiked_crusher_weapon&base=wooden_base_with_target');
    const shown = wisdomSpots(catalog, starter, open);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.some((spot) => spot.singleMouse)).toBe(false);
    expect(shown.some((spot) => spot.place.id === 'winter_hunt_fortress' && spot.stage === 'Boss')).toBe(false);
    const withBosses = wisdomSpots(catalog, starter, open, { bosses: true });
    expect(withBosses[0].singleMouse).toBe(true);
    expect(withBosses[0].wisdom).toBeGreaterThan(shown[0].wisdom);
    // A location with one stage and one mouse isn't a boss fight.
    for (const spot of withBosses.filter((spot) => spot.singleMouse))
      expect(
        new Set(catalog.populations.filter((p) => p.location === spot.place.id).map((p) => p.stage)).size,
      ).toBeGreaterThan(1);
  });

  test('a stronger trap earns at least as much wisdom', () => {
    const weak = trapFromQuery('type=physical&power=500&luck=0');
    const strong = trapFromQuery('type=physical&power=50000&luck=60');
    const at = (t: typeof weak) => wisdomSpots(catalog, t, [{ id: 'meadow', name: 'Meadow' }])[0]?.wisdom ?? 0;
    expect(at(strong)).toBeGreaterThan(at(weak));
  });
});

describe('hunter traps', () => {
  test('keep the trap and drop the place from an estimator link', () => {
    const query =
      'location=meadow&cheese=cheddar_cheese&weapon=tacky_glue_trap_weapon&base=wooden_base&charm=lucky_trinket';
    const parsed = trapFromQuery(query);
    expect(parsed.weapon).toBe('tacky_glue_trap_weapon');
    expect(parsed.charm).toBe('lucky_trinket');
    expect(trapToQuery(parsed)).toBe('charm=lucky_trinket&weapon=tacky_glue_trap_weapon&base=wooden_base');
    expect(trapFromQuery(trapToQuery(parsed))).toEqual(parsed);
  });

  test('are complete with a weapon and base, or a power type, power, and luck', () => {
    expect(isCompleteTrap(EMPTY_TRAP)).toBe(false);
    expect(isCompleteTrap(trapFromQuery('weapon=tacky_glue_trap_weapon'))).toBe(false);
    expect(isCompleteTrap(trap)).toBe(true);
    expect(isCompleteTrap(trapFromQuery('type=hydro&power=4000'))).toBe(false);
    expect(isCompleteTrap(trapFromQuery('type=hydro&power=4000&luck=10'))).toBe(true);
  });

  test('take a place’s own charm over the hunter’s', () => {
    const withCharm = trapFromQuery('weapon=a&base=b&charm=c');
    expect(setupAt(withCharm, { location: 'x', stage: '-', cheese: 'y' }).charm).toBe('c');
    expect(setupAt(withCharm, { location: 'x', stage: '-', cheese: 'y', charm: 'z' }).charm).toBe('z');
  });
});

describe('map plans with catch rates', () => {
  const data: PlannerData = {
    locations: ['Meadow', 'Town of Gnawnia'],
    stages: [''],
    cheeses: ['Cheddar', 'Brie'],
    cheeseTypes: ['Cheddar', 'Brie'],
    charms: [''],
    mice: {
      1: [
        [0, 0, 0, 4000, 1000],
        [1, 0, 1, 2000, 1000],
      ],
      2: [[0, 0, 0, 2000, 1000]],
    },
  };
  const mouse = (id: number): PlanMouse => ({ id, name: `Mouse ${id}`, type: `mouse_${id}` });

  test('count each mouse by the chance a hunt catches it', () => {
    const rates: Record<string, number> = {
      'mouse_1|Meadow': 0.5,
      'mouse_1|Town of Gnawnia': 1,
      'mouse_2|Meadow': 0.25,
    };
    const plan = buildPlan([mouse(1), mouse(2)], data, (m, row) => ({
      ...row,
      catchRate: rates[m.type + '|' + row.location],
    }));
    expect(plan.weighted).toBe(true);
    const meadow = plan.setups.find((setup) => setup.location === 'Meadow')!;
    expect(meadow.raw).toBeCloseTo(40 * 0.5 + 20 * 0.25);
    expect(meadow.hunts).toBeCloseTo(expectedHuntsToClear([0.2, 0.05]));
    // At 50% in the Meadow, mouse 1 is caught as often as in town, where it's attracted half as often.
    expect(plan.rowsByMouse.get(1)!.map((row) => [row.location, catchesPerHunt(row)])).toEqual([
      ['Meadow', 20],
      ['Town of Gnawnia', 20],
    ]);
  });

  test('without catch rates count attraction alone', () => {
    const plan = buildPlan([mouse(1), mouse(2)], data);
    expect(plan.weighted).toBe(false);
    expect(plan.setups.find((setup) => setup.location === 'Meadow')!.raw).toBe(60);
  });

  test('a spot with a mouse the trap cannot catch ranks last for clearing', () => {
    const plan = buildPlan([mouse(1), mouse(2)], data, (m, row) => ({
      ...row,
      catchRate: m.type === 'mouse_2' && row.location === 'Meadow' ? 0 : 1,
    }));
    const meadow = plan.setups.find((setup) => setup.location === 'Meadow')!;
    expect(meadow.hunts).toBe(Infinity);
    expect(rankSetups(plan.setups, 'hunts').map((setup) => setup.location)).toEqual(['Town of Gnawnia', 'Meadow']);
    expect(formatHunts(Infinity)).toBe('not every mouse can be caught');
  });

  test('Town with Cheddar uses the same failed-attraction odds before and after adding a guaranteed catch trap', () => {
    const trap = trapFromQuery('type=physical&power=5000&luck=20&attraction=0');
    const mice = miceSearch.filter((mouse) => mouse.type === 'white' || mouse.type === 'grey') as PlanMouse[];
    const ids = {
      locations: { 'Town of Gnawnia': 'town_of_gnawnia' },
      cheeses: { 'Cheddar Cheese': 'cheddar_cheese' },
      charms: {},
      stages: {},
    };
    const target = estimate(
      setupAt(trap, { location: 'town_of_gnawnia', stage: '-', cheese: 'cheddar_cheese' }),
      catalog,
    )!;
    expect(target.attractionRate).toBeCloseTo(0.7);
    for (const weight of [undefined, plannerCatchRates(catalog, ids, trap)]) {
      const plan = buildPlan(mice, plannerJson as unknown as PlannerData, weight);
      const spot = plan.setups.find((s) => s.location === 'Town of Gnawnia' && s.cheese === 'Cheddar Cheese')!;
      for (const entry of spot.mice) {
        const result = target.mice.find((m) => m.type === entry.mouse.type)!;
        expect(result.catchRate).toBe(1);
        expect(entry.rate).toBeCloseTo(result.attraction, 9);
        expect(entry.rate).toBeCloseTo(entry.mouse.type === 'white' ? 13.104 : 12.6, 6);
      }
      expect(spot.raw).toBeCloseTo(25.704, 6);
      expect(spot.hunts).toBeCloseTo(11.6773, 4);
    }
  });

  test('Mountain includes failed attractions in the time to catch Brown and White', () => {
    const setup = trapFromQuery('weapon=mouse_trebuchet_weapon&base=stone_base');
    const weight = plannerCatchRates(
      catalog,
      { locations: { Mountain: 'mountain' }, cheeses: { 'Cheddar Cheese': 'cheddar_cheese' }, charms: {}, stages: {} },
      setup,
    );
    const mice = miceSearch.filter((mouse) => mouse.type === 'white' || mouse.type === 'brown') as PlanMouse[];
    const plan = buildPlan(mice, plannerJson as unknown as PlannerData, weight);
    const spot = plan.setups.find((row) => row.location === 'Mountain' && row.cheese === 'Cheddar Cheese')!;
    expect(spot.raw.toFixed(1)).toBe('26.4');
    expect(Math.round(spot.hunts)).toBe(11);
  });

  test('work out the hunter’s catch rate from the real data', () => {
    const ids: EstimatorIds = {
      locations: { Meadow: 'meadow' },
      cheeses: { Cheddar: 'cheddar_cheese' },
      charms: {},
      stages: {},
    };
    const rateFor = plannerCatchRates(catalog, ids, trap);
    const white = { id: 0, name: 'White Mouse', type: 'white' };
    const row = { location: 'Meadow', stage: '', cheese: 'Cheddar', charm: '', rate: 30, hunts: 1000 };
    const shown = estimate(setupAt(trap, { location: 'meadow', stage: '-', cheese: 'cheddar_cheese' }), catalog);
    expect(rateFor(white, row)?.rate).toBeCloseTo(shown!.mice.find((m) => m.type === 'white')!.attraction, 9);
    expect(rateFor(white, row)?.catchRate).toBeCloseTo(shown!.mice.find((m) => m.type === 'white')!.catchRate, 9);
    expect(rateFor(white, { ...row, location: 'Nowhere' })).toBeUndefined();
  });
});

describe('a whole pasted map', () => {
  const mice = miceSearch as (PlanMouse & { abbreviated_name?: string })[];
  const headings = mapHeadings((plannerJson as unknown as PlannerData).locations);

  test('skips location headings and counts without calling them unrecognized', () => {
    const text = 'Uncaught mice (3)\nMeadow\nWhite\nGlazy\nTown of Gnawnia (1)\nBrown\n42\nNot A Mouse';
    const { matched, unmatched } = parseMice(text, mice, headings);
    expect(matched.map((m) => m.name)).toEqual(['White Mouse', 'Glazy Mouse', 'Brown Mouse']);
    expect(unmatched).toEqual(['Not A Mouse']);
  });

  test('only plans names under uncaught headings', () => {
    const text = 'Uncaught mice (1)\nWhite Mouse\nCaught mice (1)\nBrown Mouse';
    expect(parseMice(text, mice, headings).matched.map((m) => m.type)).toEqual(['white']);
  });

  test('takes every mouse on a long map', () => {
    const forty = mice.slice(0, 40);
    expect(parseMice(forty.map((m) => m.name).join('\n'), mice, headings).matched).toHaveLength(40);
  });
});

describe('cheese sources', () => {
  test('name the shops at the most common price', () => {
    const row = (shop: string, gold_cost: number) => ({ shop, gold_cost, item_costs: [], requirements: [] });
    expect(commonPriceShops([row('B', 600), row('C', 900), row('A', 600)]).map((r) => r.shop)).toEqual(['A', 'B']);
    expect(commonPriceShops([])).toEqual([]);
  });

  test('say a cheese is sold here instead of listing other shops', () => {
    const [cheddar] = cheeseWays(['Cheddar'], 'meadow');
    expect(cheddar.cheese).toEqual({ type: 'cheddar_cheese', name: 'Cheddar Cheese' });
    expect(cheddar.here?.location).toBe('meadow');
    expect(cheddar.shops).toEqual([]);
  });

  test('list recipes for a crafted cheese and skip repeats and missing cheese', () => {
    const ways = cheeseWays(['Gouda', null, 'SUPER|brie+', 'Gouda', 'Not A Cheese'], 'meadow');
    expect(ways.map((way) => way.cheese.type)).toEqual(['gouda_cheese', 'super_brie_cheese']);
    const gouda = ways[0];
    expect(gouda.here ?? gouda.shops.length > 0).toBeTruthy();
    expect(ways[1].recipes.length + ways[1].shops.length + (ways[1].here ? 1 : 0)).toBeGreaterThan(0);
  });
});

describe('Markdown', () => {
  test('lists how to get each cheese', async () => {
    const { cheeseSourcesMarkdown } = await import('@/lib/hunt-helpers-markdown');
    const md = cheeseSourcesMarkdown(['Cheddar', 'SUPER|brie+'], 'meadow');
    expect(md).toStartWith('## How to get the cheese');
    expect(md).toContain('### [Cheddar Cheese](/items/cheddar-cheese)');
    expect(md).toContain('- Buy here: ');
    expect(cheeseSourcesMarkdown([null], 'meadow')).toBe('');
  });

  test('lists the best places to earn wisdom', async () => {
    const { wisdomSpotLines } = await import('@/lib/hunt-helpers-markdown');
    const { wisdomPlaces } = await import('@/lib/wisdom-places');
    const titles = ['novice', 'recruit', 'apprentice', 'initiate', 'journeyman'];
    const lines = wisdomSpotLines(catalog, trap, wisdomPlaces(), {
      titles,
      title: 'journeyman',
      needed: 10_000,
      targetName: 'Master',
    });
    expect(lines.length).toBe(5);
    expect(lines[0]).toMatch(/wisdom per hunt, about [\d,]+ hunts to Master · [\d,]+ attractions$/);
  });
});

test('cheese shops in the same region come first', () => {
  const row = (shop: string) => ({ shop, gold_cost: 600, item_costs: [], requirements: [] });
  expect(commonPriceShops([row('A'), row('C'), row('B')], new Set(['C'])).map((r) => r.shop)).toEqual(['C', 'A', 'B']);
});
