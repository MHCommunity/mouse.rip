import { describe, expect, test } from 'bun:test';

import catchRateData from '@/data/generated/catch-rate.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';

import {
  averageRerolls,
  bossCatchRate,
  FOUR_SHRINE_GOALS,
  HUNTS,
  islandRates,
  SHRINE_GOALS,
  simulate,
  type Drops,
  type HuntRow,
  type IslandMouse,
  type SimOptions,
} from '@/app/floating-islands-calculator/calc';
import { islandBoss, islandMice } from '@/app/floating-islands-calculator/island-data';

const catalog = buildCatalog(catchRateData as unknown as RawCatchRateData);

// The sheet's rows from the treasure on, which every retreat total below is worked from.
const SHEET_TREASURE_ROW = { glass: 3.260095336, ore: 6.520190672, corsairsCurd: 6.520190672 };

// The Sim tab as the published sheet (v1.6) has it filled in: a Shrine, Sky Pirates, Loot Cache, Sky Ore high
// altitude board, 81.5% catch rate, a 50% warden, Bottled Wind before the treasure only.
const SHEET_EXAMPLE: SimOptions = {
  tiles: ['shrine', 'pirates', 'cache', 'ore'],
  highAltitude: true,
  catchRate: 0.815023834,
  wardenCatchRate: 0.5,
  resourceCatchRate: 0.815023834,
  windBeforeTreasure: true,
  windAfterTreasure: false,
};

describe('simulate', () => {
  const result = simulate(SHEET_EXAMPLE);

  test("runs the sheet's 75 hunts", () => {
    expect(result.rows).toHaveLength(HUNTS);
  });

  test("matches the sheet's hunt-by-hunt steps and drops", () => {
    const [first, second] = result.rows;
    expect(first.steps).toBe(0);
    expect(first.glass).toBeCloseTo(2.445071502, 8);
    expect(first.ore).toBeCloseTo(2.445071502, 8);
    expect(second.steps).toBeCloseTo(2.445071502, 8);
    expect(second.redSteps).toBeCloseTo(0.184976166, 8);

    // Sim!F21: the warden hunt drops nothing.
    const warden = result.rows[16];
    expect(warden.phase).toBe('warden');
    expect(warden.steps).toBeCloseTo(39.12114403, 7);
    expect(warden.redSteps).toBeCloseTo(0.8788559692, 8);
    expect(warden.glass).toBe(0);
    expect(warden.tile).toBe(4);

    // The sheet puts both of a 50% warden's average attempts on one hunt. Here the failed one takes a hunt of its
    // own and knocks the hunter back a step; the catch moves them on 3, to the treasure a hunt later than the sheet.
    const failed = result.rows[17];
    expect(failed.phase).toBe('warden');
    expect(failed.steps).toBeCloseTo(38.12114403, 7);
    expect(failed.glass).toBe(0);

    // Sim!F22: at the treasure, without wind.
    const treasure = result.rows[18];
    expect(treasure.phase).toBe('treasure');
    expect(treasure.steps).toBe(40);
    expect(treasure.glass).toBeCloseTo(3.260095336, 8);
    expect(treasure.ore).toBeCloseTo(6.520190672, 8);
    expect(treasure.corsairsCurd).toBeCloseTo(6.520190672, 8);
  });

  test("matches the sheet's no-retreat totals, less the treasure hunt the failed attempt took", () => {
    // Sim!C… totals 239.6170072 glass, 438.4828227 ore and 445.8180372 Corsair's Curd over 75 hunts. The failed
    // attempt is a hunt with no drops, so one treasure hunt drops off the end.
    const { total, perHunt } = result.noRetreat;
    expect(total.glass).toBeCloseTo(239.6170072 - SHEET_TREASURE_ROW.glass, 6);
    expect(total.ore).toBeCloseTo(438.4828227 - SHEET_TREASURE_ROW.ore, 6);
    expect(total.cloudCurd).toBe(0);
    expect(total.corsairsCurd).toBeCloseTo(445.8180372 - SHEET_TREASURE_ROW.corsairsCurd, 6);
    expect(perHunt.glass).toBeCloseTo(total.glass / HUNTS, 10);
  });

  test("treasure and warden retreats sum the hunts before them, not the sheet's extra row", () => {
    // Sim!C32 and friends sum 18 rows (the 17 before the treasure and one at it) and divide by 17. The 18 hunts
    // here are the sheet's first 17 and the failed warden attempt, which drops nothing.
    expect(result.milestones).toEqual({ encounter: 16, defeat: 18, treasure: 18 });
    for (const retreat of [result.treasureRetreat, result.wardenRetreat]) {
      expect(retreat.hunts).toBe(18);
      expect(retreat.total.glass).toBeCloseTo(53.79157304 - SHEET_TREASURE_ROW.glass, 6);
      expect(retreat.total.ore).toBeCloseTo(66.83195439 - SHEET_TREASURE_ROW.ore, 6);
      expect(retreat.total.corsairsCurd).toBeCloseTo(74.16716889 - SHEET_TREASURE_ROW.corsairsCurd, 6);
      expect(retreat.perHunt.glass).toBeCloseTo(retreat.total.glass / 18, 10);
    }
  });

  test('a warden caught first time matches the sheet hunt for hunt', () => {
    const sure = simulate({ ...SHEET_EXAMPLE, wardenCatchRate: 1 });
    expect(sure.rows[16].phase).toBe('warden');
    expect(sure.rows[17].phase).toBe('treasure');
    expect(sure.rows[17].glass).toBeCloseTo(SHEET_TREASURE_ROW.glass, 8);
    expect(sure.milestones).toEqual({ encounter: 16, defeat: 17, treasure: 17 });
    expect(sure.noRetreat.total.glass).toBeCloseTo(239.6170072, 6);
    // The sheet's 17-hunt retreat less its 18th row.
    expect(sure.treasureRetreat.total.glass).toBeCloseTo(53.79157304 - SHEET_TREASURE_ROW.glass, 6);
  });

  test('a Cloud Curd tile drops curds at the island catch rate', () => {
    const curd = simulate({ ...SHEET_EXAMPLE, tiles: ['curd', '-', '-', '-'], catchRate: 0.5 });
    // (base 2 × 2 × 1 curd tile + 1 wind) × 50%.
    expect(curd.rows[0].cloudCurd).toBeCloseTo(2.5, 10);
  });

  test('with no catches, red steps alone bring the warden out at 40', () => {
    const stuck = simulate({ ...SHEET_EXAMPLE, catchRate: 0, resourceCatchRate: 0 });
    expect(stuck.rows[39].phase).toBe('island');
    expect(stuck.rows[40].phase).toBe('warden');
    expect(stuck.noRetreat.total.glass).toBe(0);
  });

  test("a hunt that reaches the treasure a rounding hair short of 40 gets the treasure's wind", () => {
    // At 90% with a 50% warden, the steps add up to 39.99999999999996 on the hunt that reaches the treasure.
    const run = simulate({
      tiles: ['-', '-', '-', '-'],
      highAltitude: false,
      catchRate: 0.9,
      wardenCatchRate: 0.5,
      resourceCatchRate: 0.9,
      windBeforeTreasure: false,
      windAfterTreasure: true,
    });
    const arrival = run.rows.find((row) => row.phase === 'treasure');
    expect(arrival?.hunt).toBe(run.milestones.treasure ?? -1);
    expect(arrival?.steps).toBe(40);
    // (base 1 + 1 wind) × 90%.
    expect(arrival?.glass).toBeCloseTo(1.8, 10);
  });
});

describe('milestones', () => {
  // The default board on a low altitude Arcane island, with a weak trap.
  const arcane = islandRates(islandMice(catalog, 'arcane', 'Low'), 10000, 0);
  const weak: SimOptions = {
    tiles: ['shrine', 'glass', 'ore', 'cache'],
    highAltitude: false,
    catchRate: arcane.catchRate,
    wardenCatchRate: 0.1,
    resourceCatchRate: arcane.resourceCatchRate,
    windBeforeTreasure: false,
    windAfterTreasure: false,
  };

  test('a weak trap meets the warden but never reaches the treasure', () => {
    const result = simulate(weak);
    expect(result.milestones.encounter).not.toBeNull();
    expect(Math.max(...result.rows.map((row) => row.steps))).toBeLessThan(40);
    expect(result.milestones.treasure).toBeNull();
    expect(result.treasureRetreat.hunts).toBeNull();
  });

  test("the warden's catch rate moves when it's caught", () => {
    const sure = simulate({ ...weak, wardenCatchRate: 1 });
    const tenth = simulate(weak);
    const hopeless = simulate({ ...weak, wardenCatchRate: 0.01 });
    const encounter = sure.milestones.encounter ?? -1;
    expect(encounter).toBeGreaterThan(0);
    // Same walk to the warden, then one hunt, ten, or more than the island has left.
    expect(tenth.milestones.encounter).toBe(encounter);
    expect(sure.milestones.defeat).toBe(encounter + 1);
    expect(tenth.milestones.defeat).toBe(encounter + 10);
    expect(hopeless.milestones.defeat).toBeNull();
    expect(hopeless.wardenRetreat.hunts).toBeNull();
    expect(hopeless.milestones.treasure).toBeNull();
  });

  test("a warden that can't be caught still leaves the loot from before it", () => {
    const never = simulate({ ...weak, wardenCatchRate: 0 });
    const encounter = never.milestones.encounter ?? -1;
    expect(encounter).toBeGreaterThan(0);
    expect(never.rows).toHaveLength(HUNTS);
    expect(never.wardenAttempts).toBe(Infinity);
    expect(never.milestones.defeat).toBeNull();
    expect(never.milestones.treasure).toBeNull();
    expect(never.rows.slice(encounter).every((row) => row.phase === 'warden')).toBe(true);
    const before = never.rows.slice(0, encounter).reduce((sum, row) => sum + row.glass, 0);
    expect(before).toBeGreaterThan(0);
    expect(never.noRetreat.total.glass).toBeCloseTo(before);
  });

  test("the warden can't be met when the island runs out first", () => {
    const slow = simulate({ ...weak, catchRate: 0.5, tiles: ['-', '-', '-', '-'] });
    // Half a step and half a red step a hunt fill 40 on the 40th hunt; with no Shrine nothing is faster.
    expect(slow.milestones.encounter).toBe(40);
  });
});

describe('totals', () => {
  const sum = (rows: HuntRow[], key: keyof Drops) => rows.reduce((total, row) => total + row[key], 0);

  test('every retreat sums exactly the hunts the table shows before it', () => {
    for (const options of [SHEET_EXAMPLE, { ...SHEET_EXAMPLE, wardenCatchRate: 0.3, windAfterTreasure: true }]) {
      const result = simulate(options);
      for (const retreat of [result.treasureRetreat, result.wardenRetreat, result.noRetreat]) {
        const hunts = retreat.hunts ?? 0;
        expect(hunts).toBeGreaterThan(0);
        const shown = result.rows.slice(0, hunts);
        expect(shown).toHaveLength(hunts);
        for (const key of ['glass', 'ore', 'cloudCurd', 'corsairsCurd'] as const) {
          expect(retreat.total[key]).toBeCloseTo(sum(shown, key), 10);
          expect(retreat.perHunt[key]).toBeCloseTo(sum(shown, key) / hunts, 10);
        }
      }
    }
  });
});

describe('islandBoss', () => {
  test('a high altitude island brings out its own Paragon', () => {
    const boss = islandBoss(catalog, 'law', true);
    expect(boss?.kind).toBe('paragon');
    expect(boss?.mice).toEqual([{ type: 'law_paragon', name: 'Paragon of the Lawless' }]);
    // The catalog's 53.8% at 17,631 power and 82 luck; a warden would be 35.2%.
    expect(bossCatchRate(boss!, 17631, 82)).toBeCloseTo(0.5378, 4);
    expect(bossCatchRate(islandBoss(catalog, 'law', false)!, 17631, 82)).toBeCloseTo(0.352, 3);
  });

  test('every island has a boss at both altitudes', () => {
    for (const type of ['arcane', 'draconic', 'forgotten', 'hydro', 'law', 'physical', 'shadow', 'tactical'] as const) {
      expect(islandBoss(catalog, type, true)?.mice[0].type).toBe(`${type}_paragon`);
      expect(islandBoss(catalog, type, false)?.mice.map((mouse) => mouse.name)).toEqual([
        'Warden of Fog',
        'Warden of Frost',
        'Warden of Rain',
        'Warden of Wind',
      ]);
    }
  });
});

const mouse = (type: string, power: number, rate: number, effectiveness = 1): IslandMouse => ({
  type,
  name: type,
  power,
  effectiveness,
  rate,
  dropsResources: type !== 'daydreamer' && type !== 'kite_flyer',
});

describe('islandRates', () => {
  test('matches CREsim for a low altitude Shadow island', () => {
    // CREsim's mouse table and LAI attraction rates, 17,631 power and 82 luck.
    const rates = islandRates(
      [
        mouse('astrological_astronomer', 11825, 0.2),
        mouse('overcaster', 17275, 0.3),
        mouse('stratocaster', 19700, 0.21),
        mouse('daydreamer', 12565, 0.11),
        mouse('kite_flyer', 22275, 0.18),
      ],
      17631,
      82,
    );
    expect(rates.catchRate).toBeCloseTo(0.892124043, 8);
    expect(rates.resourceCatchRate).toBeCloseTo(0.6419391084, 8);
  });

  test('is within rounding of CREsim for a high altitude Shadow island', () => {
    // The sheet doesn't round luck × 1.4 down for the 300% mouse; the game, and the site's catch formula, do.
    const rates = islandRates(
      [
        mouse('astrological_astronomer', 11825, 0.235),
        mouse('overcaster', 17275, 0.225),
        mouse('stratocaster', 19700, 0.2),
        mouse('shadow_sage', 73500, 0.34, 3),
      ],
      17631,
      82,
    );
    expect(rates.catchRate).toBeCloseTo(0.815023834, 2);
    expect(rates.resourceCatchRate).toBe(rates.catchRate);
  });
});

describe('reroll tables', () => {
  test('average rerolls are one over the chance, as the sheet works them out', () => {
    expect(averageRerolls(FOUR_SHRINE_GOALS[0].chance[2])).toBeCloseTo(13.67365542388332, 10);
    expect(averageRerolls(SHRINE_GOALS[0].chance[4][0])).toBeCloseTo(5.651846269781462, 10);
    expect(averageRerolls(0)).toBeNull();
  });

  test('every goal has a chance for all nine Oculus levels', () => {
    for (const goal of FOUR_SHRINE_GOALS) expect(goal.chance).toHaveLength(9);
    for (const goal of SHRINE_GOALS) {
      for (const count of [1, 2, 3, 4] as const) expect(goal.chance[count]).toHaveLength(9);
    }
  });
});
