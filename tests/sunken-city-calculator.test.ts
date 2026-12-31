import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import sunkenCityLoot from '@/data/generated/sunken-city-loot.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import {
  BANDS,
  DIVE_COST,
  OXYGEN,
  SAND_DOLLAR,
  ZONES,
  bandOf,
  bandRates,
  catchMetres,
  charmsPerHunt,
  dive,
  flatDive,
  huntsPerStep,
  metresPerHunt,
  withCharm,
  zoneHunt,
  zonesIn,
  type ZoneHunt,
} from '@/app/sunken-city-calculator/calc';
import { EMPTY_SAVED, parseEntries } from '@/app/sunken-city-calculator/calculator';
import { LOCATION, sunkenCityData, zoneLoot } from '@/app/sunken-city-calculator/data';
import type { SetupLoot } from '@/types';

const catalog = buildCatalog(sunkenCityData(raw as unknown as RawCatchRateData));
const loot = zoneLoot(sunkenCityLoot.setups as unknown as SetupLoot[]);

describe('distance', () => {
  test('a catch moves 30 m, 10 m with an anchor, and 500 m with a Water Jet', () => {
    expect(catchMetres('')).toBe(30);
    expect(catchMetres('anchor_trinket')).toBe(10);
    expect(catchMetres('ultimate_anchoring_trinket')).toBe(10);
    expect(catchMetres('water_jet_trinket')).toBe(500);
    expect(catchMetres('smart_water_jet_trinket')).toBe(500);
    expect(catchMetres('brilliant_water_jet_trinket')).toBeUndefined();
  });

  test('a miss moves 10 m and a hunt that attracts nothing moves nothing', () => {
    // 90% attract, 60% catch: 0.6 × 500 + 0.3 × 10.
    expect(metresPerHunt({ attraction: 0.9, catches: 0.6 }, 'water_jet_trinket')).toBeCloseTo(303, 9);
    expect(metresPerHunt({ attraction: 0.9, catches: 0.6 }, '')).toBeCloseTo(21, 9);
    expect(metresPerHunt({ attraction: 0, catches: 0 }, '')).toBe(0);
    expect(huntsPerStep({ metresPerHunt: 25 })).toBe(10);
    expect(huntsPerStep({ metresPerHunt: 0 })).toBeUndefined();
  });
});

describe('zones', () => {
  test('every band has its zones, Oxygen Streams to 15,000 m and the Lair past 25,000 m', () => {
    expect(zonesIn(BANDS[0]).map((zone) => zone.stage)).not.toContain('Oxygen Stream');
    expect(zonesIn(BANDS[1]).map((zone) => zone.stage)).toContain('Oxygen Stream');
    expect(zonesIn(BANDS[2]).map((zone) => zone.stage)).toContain('Oxygen Stream');
    expect(zonesIn(BANDS[3]).map((zone) => zone.stage)).toContain('Deep Oxygen Stream');
    expect(zonesIn(BANDS[3]).map((zone) => zone.stage)).not.toContain('Lair of the Ancients');
    expect(zonesIn(BANDS[4]).map((zone) => zone.stage)).toContain('Lair of the Ancients');
    expect(BANDS.map((band) => zonesIn(band).length)).toEqual([6, 7, 7, 7, 9]);
    expect(bandOf('Coral Castle 10-15km')).toBe(BANDS[2]);
    expect(bandOf('Murky Depths 25km+')).toBe(BANDS[4]);
    expect(bandOf('Docked')).toBeUndefined();
  });

  test('every zone has attraction data and MHCT loot', () => {
    const stages = new Set(catalog.populations.map((population) => population.stage));
    for (const zone of ZONES) {
      expect(stages.has(zone.stage)).toBe(true);
      expect(loot[zone.stage]?.all).toBeDefined();
    }
    expect(stages.has('Docked')).toBe(false);
    expect(loot['Oxygen Stream'].all[OXYGEN].perCatch).toBeGreaterThan(1);
  });
});

describe('charm loot', () => {
  const drops = { [OXYGEN]: { perCatch: 2, chance: 0.5 }, [SAND_DOLLAR]: { perCatch: 1, chance: 0.4 } };

  test('the Oxygen Burst and Golden Anchor add one when a mouse drops some', () => {
    expect(withCharm(drops, 'oxygen_burst_trinket')[OXYGEN].perCatch).toBeCloseTo(2.5, 12);
    expect(withCharm(drops, 'golden_anchor_trinket')[SAND_DOLLAR].perCatch).toBeCloseTo(1.4, 12);
    expect(withCharm(drops, 'anchor_trinket')).toBe(drops);
  });

  test('a Water Jet is used on a catch and an anchor on any mouse it attracts', () => {
    expect(charmsPerHunt({ charm: 'water_jet_trinket', attraction: 0.9, catches: 0.6 })).toBe(0.6);
    expect(charmsPerHunt({ charm: 'anchor_trinket', attraction: 0.9, catches: 0.6 })).toBe(0.9);
    expect(charmsPerHunt({ charm: 'oxygen_burst_trinket', attraction: 0.9, catches: 0.6 })).toBe(0);
  });
});

describe('dive', () => {
  const zone = ZONES[0];
  const hunt = (metres: number, oxygen = 0, extra: Partial<ZoneHunt> = {}): ZoneHunt => ({
    zone,
    charm: '',
    attraction: 1,
    catches: 1,
    metresPerHunt: metres,
    oxygenPerHunt: oxygen,
    lootPerHunt: { [SAND_DOLLAR]: 1 },
    ...extra,
  });

  test('zones count equally by distance, so a slow zone takes most of the hunts', () => {
    const rates = bandRates(BANDS[0], [hunt(30), hunt(10)])!;
    // Half the metres at 1/30 hunts a metre, half at 1/10.
    expect(rates.huntsPerMetre).toBeCloseTo(0.5 / 30 + 0.5 / 10, 12);
    expect(bandRates(BANDS[0], [hunt(30), hunt(0)])).toBeUndefined();
  });

  test('canisters past the first 10 are hunts', () => {
    const rates = BANDS.map((band) => bandRates(band, [hunt(30)])!);
    const result = dive(110, rates);
    expect(result.hunts).toBeCloseTo(100, 9);
    expect(result.depth).toBeCloseTo(3000, 9);
    expect(result.bands.map((row) => Math.round(row.metres))).toEqual([2000, 1000]);
    expect(result.loot[SAND_DOLLAR]).toBeCloseTo(100, 9);
    expect(dive(DIVE_COST - 1, rates).tooFew).toBe(true);
  });

  test('canisters found on the way go further', () => {
    const plain = dive(
      110,
      BANDS.map((band) => bandRates(band, [hunt(30)])!),
    );
    const found = dive(
      110,
      BANDS.map((band) => bandRates(band, [hunt(30, 0.5)])!),
    );
    expect(found.depth).toBeCloseTo(plain.depth * 2, 6);
    expect(found.oxygenFound).toBeCloseTo(100, 6);
    const endless = dive(
      110,
      BANDS.map((band) => bandRates(band, [hunt(30, 1)])!),
    );
    expect(endless.endless).toBe(true);
  });

  test('a flat estimate without a trap', () => {
    expect(flatDive(60, 0.5, 'water_jet_trinket')).toEqual({ depth: 50 * 255, hunts: 50 });
    expect(flatDive(5, 0.5).depth).toBe(0);
  });
});

describe('with the site’s data', () => {
  test('a Water Jet dive with anchors in the treasure zones', () => {
    const rates = BANDS.map((band) =>
      bandRates(
        band,
        zonesIn(band).map((z) => {
          const charm = z.type === 'treasure' ? 'anchor_trinket' : 'water_jet_trinket';
          const result = estimate(
            {
              ...EMPTY_SETUP,
              location: LOCATION,
              stage: z.stage,
              cheese: 'gouda_cheese',
              weapon: 'oasis_water_node_weapon',
              base: 'clockwork_base',
              charm,
            },
            catalog,
          )!;
          return zoneHunt(
            z,
            charm,
            { attraction: result.overall.attraction / 100, catches: result.overall.catches / 100 },
            loot[z.stage][band.key] ?? loot[z.stage].all,
          );
        }),
      )!,
    );
    const result = dive(200, rates);
    expect(result.hunts).toBeGreaterThan(190);
    expect(result.depth).toBeGreaterThan(5000);
    expect(result.loot[SAND_DOLLAR]).toBeGreaterThan(0);
    expect(result.charms.water_jet_trinket).toBeGreaterThan(0);
  });

  test('the Ultimate Anchor catches everything it attracts', () => {
    const result = estimate(
      {
        ...EMPTY_SETUP,
        location: LOCATION,
        stage: 'Monster Trench',
        cheese: 'gouda_cheese',
        weapon: 'oasis_water_node_weapon',
        base: 'clockwork_base',
        charm: 'ultimate_anchoring_trinket',
      },
      catalog,
    )!;
    expect(result.overall.catches).toBeCloseTo(result.overall.attraction, 9);
  });
});

describe('saved entries', () => {
  const stored = <T>(value: T): T => JSON.parse(JSON.stringify(value));

  test('the empty form loads again, zones keep their order, and unknown zones are refused', () => {
    expect(parseEntries(stored(EMPTY_SAVED))).toEqual(EMPTY_SAVED);
    expect(parseEntries({ ...stored(EMPTY_SAVED), stopIn: ['danger', 'treasure'] })?.stopIn).toEqual([
      'treasure',
      'danger',
    ]);
    expect(parseEntries({ ...stored(EMPTY_SAVED), stopIn: ['volcano'] })).toBeUndefined();
    expect(parseEntries({ ...stored(EMPTY_SAVED), canisters: 5_000_000 })?.canisters).toBe(100_000);
  });
});
