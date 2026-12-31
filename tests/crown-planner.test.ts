import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import mice from '@/data/generated/mice.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import {
  CROWNS,
  bestSpotByMouse,
  closestCrowns,
  crownFor,
  crownTotals,
  groupByLocation,
  huntableMice,
  indexMice,
  needsFor,
  nextCrown,
  parseCatches,
  rankSpots,
  spotRates,
  type CrownGear,
  type SpotRates,
} from '@/lib/crown-planner';

const index = indexMice(
  mice.map((mouse) => ({ type: mouse.type, name: mouse.name, abbreviatedName: mouse.abbreviated_name })),
);
const parse = (text: string) => parseCatches(text, index);
const entries = (text: string) => Object.fromEntries(parse(text).counts);

describe('crown tiers', () => {
  test('match MHWiki', () => {
    expect(CROWNS.map((crown) => crown.catches)).toEqual([10, 100, 500, 1000, 2500]);
  });

  test('earned and next crowns', () => {
    expect(crownFor(9)).toBeUndefined();
    expect(crownFor(10)?.key).toBe('bronze');
    expect(crownFor(2499)?.key).toBe('platinum');
    expect(crownFor(9999)?.key).toBe('diamond');
    expect(nextCrown(0)?.key).toBe('bronze');
    expect(nextCrown(100)?.key).toBe('gold');
    expect(nextCrown(2500)).toBeUndefined();
  });
});

describe('parseCatches', () => {
  test('reads a name and count on each line, split by a tab, comma, colon, or space', () => {
    expect(entries('Glazy Mouse\t120\nAbominable Snow Mouse, 1,234\nBrown: 7\nWhite Mouse 3')).toEqual({
      glazed: 120,
      abominable_snow: 1234,
      brown: 7,
      white: 3,
    });
  });

  test('reads tsitu Crown Solver lists: a name line, then a count line', () => {
    expect(entries('Glazy\n99\nAbominable Snow\n350\nThree\n12\nThunderlord\n5')).toEqual({
      glazed: 99,
      abominable_snow: 350,
      three_mouseketeers: 12,
      thunderlord: 5,
    });
  });

  test('reads MouseHunt Improved’s King’s Crowns export: a count line, then a name line, under headings', () => {
    const text = [
      'Diamond Crown (1)',
      'Earned at 2500 catches',
      '3012',
      'Glazy Mouse',
      'Gold Crown (2)',
      'Earned at 500 catches',
      '612',
      'Abominable Snow Mouse',
      '501',
      'M400',
      '',
    ].join('\n');
    const result = parse(text);
    expect(Object.fromEntries(result.counts)).toEqual({ glazed: 3012, abominable_snow: 612, m400: 501 });
    expect(result.unknown).toEqual([]);
    expect(result.uncounted).toEqual([]);
  });

  test('reads the bookmarklet’s JSON and the game’s hunting stats', () => {
    expect(entries('{"Glazy": 120, "Dread Pirate Mousert": 4}')).toEqual({ glazed: 120, dread_pirate_mousert: 4 });
    expect(
      entries(
        '{"hunting_stats":[{"name":"Glazy Mouse","num_catches":"1,200"},{"name":"Brown Mouse","num_catches":3}]}',
      ),
    ).toEqual({
      glazed: 1200,
      brown: 3,
    });
  });

  test('prefers a name over a type that spells another mouse', () => {
    expect(entries('Desert Archer\t3\nFlame Archer\t4')).toEqual({ desert_archer_weak: 3, desert_archer: 4 });
  });

  test('keeps a mouse’s higher count and reports what it could not read', () => {
    const result = parse('Glazy, 5\nGlazy, 50\nNot A Real Mouse, 9\nBrown Mouse\nMouse\tCatches');
    expect(Object.fromEntries(result.counts)).toEqual({ glazed: 50 });
    expect(result.unknown).toEqual(['Not A Real Mouse']);
    expect(result.uncounted).toEqual(['Brown Mouse']);
  });

  test('does not split a name that ends in digits', () => {
    expect(entries('M400\n20')).toEqual({ m400: 20 });
    expect(entries('M1000 7')).toEqual({ m1000: 7 });
  });
});

describe('needs and totals', () => {
  const counts = new Map([
    ['glazed', 95],
    ['brown', 600],
    ['white', 2500],
  ]);

  test('needsFor lists mice short of the target with the next crown on the way', () => {
    const needs = needsFor(counts, 'gold');
    expect([...needs.keys()]).toEqual(['glazed']);
    expect(needs.get('glazed')).toMatchObject({ count: 95, toTarget: 405, toNext: 5, next: { key: 'silver' } });
    expect(needsFor(counts, 'gold', ['abominable_snow']).get('abominable_snow')).toMatchObject({
      count: 0,
      toNext: 10,
    });
  });

  test('crownTotals counts mice with each crown and the catches left', () => {
    const totals = crownTotals(counts, ['abominable_snow']);
    expect(totals.map(({ crown, earned, short }) => [crown.key, earned, short])).toEqual([
      ['bronze', 3, 1],
      ['silver', 2, 2],
      ['gold', 2, 2],
      ['platinum', 1, 3],
      ['diamond', 1, 3],
    ]);
    expect(totals[1].catchesLeft).toBe(5 + 100);
  });
});

describe('ranking', () => {
  const spots: SpotRates[] = [
    {
      location: 'a',
      stage: '-',
      cheese: 'brie_cheese',
      byWeapon: [
        {
          weapon: 'x',
          mice: [
            { type: 'glazed', perHunt: 0.2 },
            { type: 'brown', perHunt: 0.5 },
          ],
        },
        { weapon: 'y', mice: [{ type: 'glazed', perHunt: 0.3 }] },
      ],
    },
    {
      location: 'b',
      stage: '-',
      cheese: 'gouda_cheese',
      byWeapon: [{ weapon: 'x', mice: [{ type: 'white', perHunt: 0.4 }] }],
    },
    {
      location: 'a',
      stage: '-',
      cheese: 'gouda_cheese',
      byWeapon: [{ weapon: 'x', mice: [{ type: 'brown', perHunt: 0.9 }] }],
    },
  ];
  const needs = needsFor(
    new Map([
      ['glazed', 98],
      ['white', 10],
      ['brown', 100],
    ]),
    'silver',
  );

  test('scores each spot with its best weapon and skips mice that are done', () => {
    const ranked = rankSpots(spots, needs, 'catches');
    expect(ranked.map((spot) => [spot.location, spot.cheese, spot.weapon, spot.catches])).toEqual([
      ['b', 'gouda_cheese', 'x', 0.4],
      ['a', 'brie_cheese', 'y', 0.3],
    ]);
  });

  test('a well-sampled recommendation beats a higher uncounted rate in both lists', () => {
    const direct = { ...spots[0], sample: 1000 };
    const uncounted = {
      ...spots[0],
      location: 'elsewhere',
      sample: 0,
      byWeapon: [{ weapon: 'x', mice: [{ type: 'glazed', perHunt: 0.31 }] }],
    };
    for (const sort of ['catches', 'crowns'] as const) {
      expect(rankSpots([uncounted, direct], needs, sort)[0].location).toBe('a');
    }
    expect(bestSpotByMouse([uncounted, direct]).get('glazed')?.location).toBe('a');
    expect(bestSpotByMouse([direct, uncounted]).get('glazed')?.location).toBe('a');
    expect(bestSpotByMouse([uncounted]).get('glazed')?.location).toBe('elsewhere');
  });

  test('the crowns sort favors mice nearly at a crown', () => {
    const ranked = rankSpots(spots, needs, 'crowns');
    // Glazy is 2 short of Silver (0.3 / 2) and White is 90 short (0.4 / 90).
    expect(ranked[0]).toMatchObject({ location: 'a', weapon: 'y' });
    expect(ranked[0].crowns).toBeCloseTo(0.15);
  });

  test('groups spots by location in the order of their best spot', () => {
    const groups = groupByLocation(rankSpots(spots, needsFor(new Map([['brown', 0]]), 'silver'), 'catches'), 'catches');
    expect(groups.map((group) => [group.location, group.spots.map((spot) => spot.cheese)])).toEqual([
      ['a', ['gouda_cheese', 'brie_cheese']],
    ]);
  });

  test('closest crowns come first, with hunts at each mouse’s best spot', () => {
    const best = bestSpotByMouse(spots);
    expect(best.get('glazed')).toMatchObject({ weapon: 'y', perHunt: 0.3 });
    const closest = closestCrowns(needs, best);
    expect(closest.map((entry) => entry.need.type)).toEqual(['glazed', 'white']);
    expect(closest[0].hunts).toBeCloseTo(2 / 0.3);
  });
});

describe('with the catch rate data', () => {
  const catalog = buildCatalog(raw as unknown as RawCatchRateData);
  const gear: CrownGear = {
    weapons: ['chrome_storm_wrought_ballista_weapon', 'dark_magic_mirror_weapon'],
    base: 'denture_base',
    charm: '',
    goldenShield: true,
    riftstalker: false,
    bonuses: [],
    dragonsMight: false,
    bonusPower: 0,
    bonusLuck: 0,
    umbraFloor: 0,
  };

  test('estimates every spot once and ranks a beginner’s mice in the starting areas', () => {
    const spots = spotRates(catalog, gear);
    expect(spots.length).toBeGreaterThan(500);
    const keys = spots.map((spot) => spot.location + spot.stage + spot.cheese);
    expect(new Set(keys).size).toBe(keys.length);
    const needs = needsFor(
      new Map([
        ['glazed', 0],
        ['brown', 5],
        ['white', 5],
      ]),
      'bronze',
    );
    const ranked = rankSpots(spots, needs, 'catches');
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0].mice.every((mouse) => needs.has(mouse.type))).toBe(true);
    for (const measured of [true, false]) {
      const group = ranked.filter((s) => (s.sample ?? 0) >= 100 === measured);
      expect(group.slice(1).every((spot, i) => spot.catches <= group[i].catches)).toBe(true);
    }
  });

  test('includes special charm populations even without a plain counterpart', () => {
    const special = catalog.populations.find((p) => p.charm !== '-' && catalog.charms.has(p.charm))!;
    const spots = spotRates({ ...catalog, populations: [special] }, { ...gear, charm: special.charm });
    expect(spots[0]?.sample).toBe(special.sample);
  });
  test('has no spots without a usable weapon and base', () => {
    expect(spotRates(catalog, { ...gear, weapons: ['not_a_weapon'] })).toEqual([]);
    expect(spotRates(catalog, { ...gear, base: '' })).toEqual([]);
  });

  test('every huntable mouse is in the name index', () => {
    const huntable = huntableMice(catalog);
    expect(huntable.size).toBeGreaterThan(1000);
    const indexed = new Set(index.values());
    expect([...huntable].filter((type) => !indexed.has(type))).toEqual([]);
  });
});
