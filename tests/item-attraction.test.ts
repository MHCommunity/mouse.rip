import { describe, expect, test } from 'bun:test';

import rawCatchRate from '@/data/generated/catch-rate.json';
import { buildCatalog, type Catalog, type Item, type Population, type RawCatchRateData } from '@/lib/catch-rate/data';
import { miceAttractedByCharm, miceAttractedByCheese, spotEstimatorLink } from '@/lib/item-attraction';

const charmItem = (type: string, name: string): [string, Item] => [
  type,
  { type, name, powerType: '', power: 0, bonus: 0, attraction: 0, luck: 0, freshness: 0 },
];

const population = (
  stage: string,
  cheese: string,
  charm: string,
  sample: number,
  mice: Record<string, number>,
  location = 'meadow',
): Population => ({
  location,
  stage,
  cheese,
  charm,
  source: 'mhct',
  sample,
  mice: Object.entries(mice).map(([type, rate]) => ({ type, rate })),
});

function catalog(populations: Population[]): Catalog {
  return {
    locations: [
      { id: 'meadow', name: 'Meadow' },
      { id: 'rift_whisker_woods', name: 'Whisker Woods Rift' },
    ],
    locationName: new Map([
      ['meadow', 'Meadow'],
      ['rift_whisker_woods', 'Whisker Woods Rift'],
    ]),
    cheeseName: new Map([
      ['brie_cheese', 'Brie Cheese'],
      ['gouda_cheese', 'Gouda Cheese'],
      ['brie_string_cheese', 'Brie String Cheese'],
    ]),
    populations,
    mice: new Map(
      [
        ['white', 'White Mouse'],
        ['grey', 'Grey Mouse'],
        ['glazed', 'Glazy Mouse'],
        ['rift_cherry', 'Cherry Sprite Mouse'],
      ].map(([type, name]) => [type, { type, name, power: 0, effectiveness: {}, points: 0, gold: 0, wisdom: 0 }]),
    ),
    weapons: new Map(),
    bases: new Map(),
    charms: new Map([charmItem('cherry_trinket', 'Cherry Charm'), charmItem('luck_trinket', 'Luck Charm')]),
    groups: {},
  };
}

describe('miceAttractedByCheese', () => {
  test('lists each mouse once, at its best spot, best rate first, with its other spots after', () => {
    const data = catalog([
      population('-', 'brie_cheese', '-', 1000, { white: 60, grey: 40 }),
      population('-', 'brie_cheese', '-', 500, { grey: 80, glazed: 20 }, 'rift_whisker_woods'),
    ]);
    const mice = miceAttractedByCheese(data, 'brie_cheese');
    expect(mice.map((mouse) => mouse.name)).toEqual(['Grey Mouse', 'White Mouse', 'Glazy Mouse']);
    expect(mice[0].spots.map((spot) => [spot.locationName, spot.rate])).toEqual([
      ['Whisker Woods Rift', 8000],
      ['Meadow', 4000],
    ]);
  });

  test('prefers the sample without a charm, then one with a charm that changes nothing', () => {
    const data = catalog([
      population('-', 'brie_cheese', 'luck_trinket', 5000, { white: 90 }),
      population('-', 'brie_cheese', '-', 200, { white: 70 }),
      population('Day', 'brie_cheese', 'luck_trinket', 300, { grey: 50 }),
      population('Day', 'brie_cheese', 'cherry_trinket', 900, { grey: 10 }),
    ]);
    const [white, grey] = miceAttractedByCheese(data, 'brie_cheese');
    expect(white.spots[0]).toMatchObject({ rate: 7000, sample: 200, charm: null });
    // A charm that doesn't change attraction isn't named, but the estimator link arms it to match the sample.
    expect(grey.spots[0]).toMatchObject({ stage: 'Day', rate: 5000, charm: null, sampleCharmName: 'Luck Charm' });
  });

  test('names an attraction charm when it was the only way the setup was sampled', () => {
    const data = catalog([population('-', 'brie_string_cheese', 'cherry_trinket', 400, { rift_cherry: 22 })]);
    expect(miceAttractedByCheese(data, 'brie_string_cheese')[0].spots[0]).toMatchObject({
      charm: 'cherry_trinket',
      charmName: 'Cherry Charm',
    });
  });

  test('a closed event remains in the history but never displaces a current hunting spot', () => {
    const data = catalog([
      population('-', 'brie_cheese', '-', 5000, { white: 90, grey: 10 }, 'closed'),
      population('-', 'brie_cheese', '-', 500, { white: 25, glazed: 75 }),
    ]);
    data.locationName.set('closed', 'Retired event area');
    const rows = miceAttractedByCheese(data, 'brie_cheese');
    expect(rows.find((row) => row.type === 'white')?.spots.map((s) => s.location)).toEqual(['meadow', 'closed']);
    expect(rows.at(-1)?.type).toBe('grey');
  });

  test('puts a small sample after a trusted one, whatever its rate', () => {
    const data = catalog([
      population('-', 'gouda_cheese', '-', 12, { white: 100 }),
      population('-', 'gouda_cheese', '-', 2000, { grey: 30 }, 'rift_whisker_woods'),
    ]);
    expect(miceAttractedByCheese(data, 'gouda_cheese').map((mouse) => mouse.type)).toEqual(['grey', 'white']);
  });
});

describe('miceAttractedByCharm', () => {
  test('keeps mice the charm attracts clearly more often than the same setup without it', () => {
    const data = catalog([
      population('-', 'brie_cheese', '-', 1000, { white: 50, grey: 30, glazed: 20 }),
      population('-', 'brie_cheese', 'cherry_trinket', 400, { white: 52, grey: 20, glazed: 28 }),
    ]);
    const mice = miceAttractedByCharm(data, 'cherry_trinket');
    expect(mice.map((mouse) => mouse.type)).toEqual(['glazed']);
    expect(mice[0].spots[0]).toMatchObject({ rate: 2800, withoutCharm: 2000, cheeseName: 'Brie Cheese' });
  });

  test('keeps a setup only sampled with the charm, with no rate to compare', () => {
    const data = catalog([
      population('-', 'brie_string_cheese', 'cherry_trinket', 157, { rift_cherry: 22 }, 'rift_whisker_woods'),
    ]);
    expect(miceAttractedByCharm(data, 'cherry_trinket')[0].spots[0]).toMatchObject({
      locationName: 'Whisker Woods Rift',
      rate: 2200,
      withoutCharm: undefined,
    });
  });

  test('a mouse that never came without the charm has a rate of 0 without it', () => {
    const data = catalog([
      population('-', 'brie_cheese', '-', 1000, { white: 100 }),
      population('-', 'brie_cheese', 'cherry_trinket', 400, { white: 70, rift_cherry: 30 }),
    ]);
    expect(miceAttractedByCharm(data, 'cherry_trinket')[0]).toMatchObject({
      type: 'rift_cherry',
      spots: [{ withoutCharm: 0 }],
    });
  });

  test('lists nothing for a charm that does not change attraction', () => {
    const data = catalog([
      population('-', 'brie_cheese', '-', 1000, { white: 50 }),
      population('-', 'brie_cheese', 'luck_trinket', 400, { white: 90 }),
    ]);
    expect(miceAttractedByCharm(data, 'luck_trinket')).toEqual([]);
  });
});

describe('the real catch rate data', () => {
  const real = buildCatalog(rawCatchRate as unknown as RawCatchRateData);

  test('SUPER|brie+ attracts hundreds of mice, each linked to the estimator at its best spot', () => {
    const mice = miceAttractedByCheese(real, 'super_brie_cheese');
    expect(mice.length).toBeGreaterThan(300);
    const glazy = mice.find((mouse) => mouse.type === 'glazed');
    if (glazy) expect(glazy.spots.length).toBeGreaterThan(0);
    const [best] = mice;
    expect(spotEstimatorLink(real, best.type, best.spots[0])?.href).toContain('cheese=super_brie_cheese');
  });

  test('the Cherry Charm brings in the Cherry Sprite in Whisker Woods Rift', () => {
    const sprite = miceAttractedByCharm(real, 'cherry_trinket').find((mouse) => mouse.type === 'rift_cherry');
    expect(sprite?.spots[0].locationName).toBe('Whisker Woods Rift');
    expect(spotEstimatorLink(real, 'rift_cherry', sprite!.spots[0])?.href).toContain('charm=cherry_trinket');
  });

  test('the Rotten Charms bring in the Lab Technician and Hazmat Mice at Toxic Spill', () => {
    const technician = miceAttractedByCharm(real, 'staling_trinket').find((mouse) => mouse.type === 'lab_technician');
    expect(technician?.spots[0].locationName).toBe('Toxic Spill');
    const hazmat = miceAttractedByCharm(real, 'super_staling_trinket').find((mouse) => mouse.type === 'hazmat');
    expect(hazmat?.spots[0].locationName).toBe('Toxic Spill');
  });

  test('the Artisan Charm brings in the Blacksmith in Muridae Market', () => {
    const blacksmith = miceAttractedByCharm(real, 'artisan_trinket').find((mouse) => mouse.type === 'blacksmith');
    expect(blacksmith?.spots[0].locationName).toBe('Muridae Market');
  });
});
