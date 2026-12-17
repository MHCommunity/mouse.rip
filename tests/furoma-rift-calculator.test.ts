import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import itemDrops from '@/data/generated/item-drops.json';
import setupLoot from '@/data/generated/setup-loot.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP, cheesesFor } from '@/lib/catch-rate/options';
import {
  ATTUNED_INDUCTION_BASE,
  BATTERY,
  BRANCH,
  ENERCHI_CHARM,
  FRAGMENT,
  SHIELDING_CHARM,
  SUGGESTED_CHEESE,
  battery,
  cumulativeEnerchi,
  drainPerHunt,
  cycleBalance,
  enerchiBalance,
  farmEnerchi,
  huntCycle,
  huntLevel,
  levelsHunted,
  oddsFromEstimate,
  repairPlan,
  retreatRefund,
  trainingGroundsEnerchiPerHunt,
  wholeCycle,
  yieldPerHunt,
  type Cycle,
  type LevelInput,
  type Odds,
} from '@/app/furoma-rift-calculator/calc';
import {
  LOCATION,
  PAGODA,
  TRAINING_GROUNDS,
  furomaRiftData,
  pagodaLoot,
  trainingGroundsEnerchi,
} from '@/app/furoma-rift-calculator/data';
import type { ItemDropper, SetupLoot } from '@/types';

const data = furomaRiftData(raw as unknown as RawCatchRateData);
const catalog = buildCatalog(data);
const drops = itemDrops as unknown as Record<string, ItemDropper[]>;
const loot = pagodaLoot((itemId) => drops[String(itemId)] ?? []);

// Toast's Hunts tab at battery 10 with Null Onyx Gorgonzola: CRE!H1 (catch), H2 (fail to attract), H3 (fail to catch).
const TOAST_CATCH = 0.7952036026;
const TOAST_FTC = 4 * 0.05104909936;
const TOAST_FTA = 0.1537472981 - 0.75 * TOAST_FTC;
const toastOdds = (type = 'rift_dojo_sensei'): Odds => ({
  catch: TOAST_CATCH,
  attracted: 1 - TOAST_FTA,
  catches: [{ type, perHunt: TOAST_CATCH }],
});

// Toast's Setup tab: Chrome Celestial Dissonance, Attuned Enerchi Induction Base, Enerchi Charm, Riftstalker Codex,
// 20% aura power and 11 luck.
const TOAST_SETUP = {
  ...EMPTY_SETUP,
  location: LOCATION,
  stage: PAGODA,
  weapon: 'chrome_celestial_dissonance_weapon',
  base: ATTUNED_INDUCTION_BASE,
  charm: ENERCHI_CHARM,
  goldenShield: true,
  riftstalker: true,
  bonusPower: 20,
  bonusLuck: 11,
};

function toastLevels(): Record<number, LevelInput> {
  const levels: Record<number, LevelInput> = {};
  for (const level of BATTERY) {
    const cheese = SUGGESTED_CHEESE[level.level];
    const result = estimate({ ...TOAST_SETUP, cheese, extras: { battery: level.level } }, catalog);
    levels[level.level] = { cheese, odds: result ? oddsFromEstimate(result) : undefined };
  }
  return levels;
}

describe('battery table', () => {
  test('cumulative Enerchi adds up the capacities, as in the Frift Effects tab', () => {
    let sum = 0;
    for (const level of BATTERY) {
      sum += level.capacity;
      expect(level.cumulative).toBe(sum);
    }
    expect(cumulativeEnerchi(10)).toBe(3600);
    expect(cumulativeEnerchi(0)).toBe(0);
  });

  test('retreating keeps half of what is left, matching Toast\'s "Enerchi wasted by retreating" column', () => {
    expect(BATTERY.map((level) => retreatRefund(level.level))).toEqual([0, 10, 32, 70, 130, 230, 385, 610, 917, 1312]);
  });

  test("Ulver's cycle: leaving battery 4 with 9.2 Enerchi in it gives back 74", () => {
    expect(retreatRefund(4, 9.2038017)).toBe(74);
  });

  test("a cycle run dry costs the full charge, not the 3,580 Toast's Calculator tab shows", () => {
    // Calculator!E4 subtracts battery 1's capacity (20) where nothing is left to subtract.
    expect(cumulativeEnerchi(10) - retreatRefund(1)).toBe(3600);
    // Leaving after battery 4: 3,460 hunted away and 70 of the 140 left lost. The sheet's formula says 3,550.
    expect(cumulativeEnerchi(10) - retreatRefund(4)).toBe(3530);
  });
});

describe('Enerchi drained per hunt', () => {
  test("Toast's Hunts tab: 31.79 a hunt, 30.67 hunts and 24.39 catches at battery 10", () => {
    const drain = drainPerHunt(toastOdds(), 10);
    expect(drain).toBeCloseTo(31.78971848, 6);
    const hunts = battery(10).capacity / drain;
    expect(hunts).toBeCloseTo(30.67029363, 6);
    expect(hunts * TOAST_CATCH).toBeCloseTo(24.38912798, 6);
  });

  test("Ulver's Calculations tab, where half of failed catches pillage", () => {
    const ulver = (catchRate: number, attraction: number, level: number) =>
      drainPerHunt({ catch: catchRate * attraction, attracted: attraction }, level, { pillageShare: 0.5 });
    expect(ulver(0.7791354555, 0.9921, 10)).toBeCloseTo(32.77849643, 6);
    expect(ulver(0.6780124743, 0.99052, 9)).toBeCloseTo(21.13523279, 6);
    expect(ulver(0.9151064497, 0.98725, 8)).toBeCloseTo(10.69233368, 6);
  });

  test('a Shielding Charm stops pillages, so a failed catch costs the same as a miss', () => {
    const odds = { catch: 0.5, attracted: 0.9 };
    expect(drainPerHunt(odds, 10, { shielding: true })).toBeCloseTo(0.5 * 30 + 0.5 * 35, 9);
    const cycle = huntCycle({
      entry: 10,
      exit: 10,
      levels: { 10: { cheese: 'rift_onyx_cheese', odds: { ...odds, catches: [] } } },
      base: '',
      charm: SHIELDING_CHARM,
      loot,
    });
    expect(cycle.rows[0].drain).toBeCloseTo(32.5, 9);
  });
});

describe('loot', () => {
  // Made-up rows rather than MHCT's, whose figures change with every data update.
  test('Pagoda loot counts Furoma Rift drops only, by mouse, with the fragment chance as a fraction', () => {
    const dropper = (mouse: string, locations: string[], likelihood: number, perCatch: number): ItemDropper => ({
      mouse_name: mouse,
      mouse_slug: mouse,
      locations,
      catches: 100,
      drop_likelihood: likelihood,
      drops_per_catch: perCatch,
      min: 1,
      max: 4,
    });
    const rows: Record<number, ItemDropper[]> = {
      // Battery Fragments
      2082: [dropper('rift-dojo-master', ['Furoma Rift'], 85, 3.4), dropper('rift-archer', ['Burroughs Rift'], 50, 1)],
      // Rift Blossom Branch
      2084: [dropper('rift-dojo-sensei', ['Furoma Rift', 'Burroughs Rift'], 100, 1)],
    };
    const fixed = pagodaLoot((itemId) => rows[itemId] ?? []);

    expect(fixed).toEqual({
      rift_dojo_master: { perCatch: { [FRAGMENT]: 3.4 }, fragmentChance: 0.85 },
      rift_dojo_sensei: { perCatch: { [BRANCH]: 1 }, fragmentChance: 0 },
    });
  });

  test("Toast's Loot tab: 219.5 Battery Fragments at battery 10, with the Attuned base's extra one a catch", () => {
    const odds = toastOdds();
    const perHunt = yieldPerHunt(odds, loot, ATTUNED_INDUCTION_BASE, '');
    const hunts = battery(10).capacity / drainPerHunt(odds, 10);
    expect(perHunt.fragments * hunts).toBeCloseTo(219.5021518, 5);
    expect(yieldPerHunt(odds, loot, '', '').fragments * hunts).toBeCloseTo(195.1130239, 5);
  });

  test("Enerchi: each mouse's own drop plus the base on catches that drop some", () => {
    const odds = toastOdds();
    const catches = TOAST_CATCH;
    // The sheet's Attuned base bonus (Loot!B19) is 3 a catch; the Supreme Sensei drops 4 of its own.
    expect(yieldPerHunt(odds, loot, ATTUNED_INDUCTION_BASE, '').enerchi).toBeCloseTo(catches * (4 + 3), 9);
    expect(yieldPerHunt(odds, loot, ATTUNED_INDUCTION_BASE, ENERCHI_CHARM).enerchi).toBeCloseTo(catches * 9, 9);
    // A Dancing Assassin drops none, so only an Enerchi Charm gets the bonus going.
    const assassin = toastOdds('rift_assassin');
    expect(yieldPerHunt(assassin, loot, ATTUNED_INDUCTION_BASE, '').enerchi).toBe(0);
    expect(yieldPerHunt(assassin, loot, ATTUNED_INDUCTION_BASE, ENERCHI_CHARM).enerchi).toBeCloseTo(catches * 5, 9);
  });

  // Toast's Loot tab: MHCT's Enerchi per catch in the Training Grounds, and the share of catches that drop some.
  const TOAST_TRAINING_GROUNDS = {
    brie_string_cheese: { perCatch: 3.43, dropChance: 0.7927 },
    magical_string_cheese: { perCatch: 3.48, dropChance: 0.7668 },
    maki_string_cheese: { perCatch: 3.95, dropChance: 0.7632 },
    swiss_string_cheese: { perCatch: 2.59, dropChance: 0.6028 },
    marble_string_cheese: { perCatch: 2.48, dropChance: 0.5957 },
  };

  test("Training Grounds Enerchi from Toast's MHCT averages", () => {
    const toast = TOAST_TRAINING_GROUNDS;
    expect(trainingGroundsEnerchiPerHunt(toast, 0.5, 'brie_string_cheese', ATTUNED_INDUCTION_BASE, '')).toBeCloseTo(
      0.5 * (3.43 + 3 * 0.7927),
      9,
    );
    expect(trainingGroundsEnerchiPerHunt(toast, 0.5, 'brie_string_cheese', '', ENERCHI_CHARM)).toBeCloseTo(
      0.5 * 5.43,
      9,
    );
    expect(trainingGroundsEnerchiPerHunt(toast, 0.5, 'unknown_cheese', '', '')).toBeUndefined();
  });

  test("MHCT's current Training Grounds Enerchi is close to Toast's for each cheese", () => {
    const enerchi = trainingGroundsEnerchi((setupLoot as Record<string, { setups: SetupLoot[] }>)[LOCATION].setups);
    for (const [cheese, toast] of Object.entries(TOAST_TRAINING_GROUNDS)) {
      expect(enerchi[cheese]?.perCatch).toBeGreaterThan(toast.perCatch * 0.75);
      expect(enerchi[cheese]?.perCatch).toBeLessThan(toast.perCatch * 1.25);
      expect(enerchi[cheese]?.dropChance).toBeGreaterThan(toast.dropChance - 0.1);
      expect(enerchi[cheese]?.dropChance).toBeLessThan(toast.dropChance + 0.1);
    }
  });
});

describe("a cycle with the site's engine", () => {
  test("Toast's setup reaches the sheet's power and luck at battery 10", () => {
    const result = estimate({ ...TOAST_SETUP, cheese: 'rift_onyx_cheese', extras: { battery: 10 } }, catalog);
    expect(result?.trap.power).toBe(567951);
    expect(result?.trap.luck).toBe(151);
  });

  test("battery 10 lands close to the sheet's 30.67 hunts and 219.5 fragments", () => {
    const levels = toastLevels();
    const cycle = huntCycle({ entry: 10, exit: 10, levels, base: ATTUNED_INDUCTION_BASE, charm: ENERCHI_CHARM, loot });
    expect(cycle.rows[0].hunts).toBeCloseTo(30.67, 0);
    expect(cycle.rows[0].fragments).toBeCloseTo(219.5, -1);
  });

  test("the whole run, 10 down to 1, comes within a few percent of the sheet's 491 hunts and 821 fragments", () => {
    const cycle = huntCycle({
      entry: 10,
      exit: 1,
      levels: toastLevels(),
      base: ATTUNED_INDUCTION_BASE,
      charm: ENERCHI_CHARM,
      loot,
    });
    const whole = wholeCycle(cycle);
    expect(whole.rows.map((row) => row.level)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(Math.abs(whole.totals.hunts - 491.26) / 491.26).toBeLessThan(0.05);
    expect(Math.abs(whole.totals.fragments - 820.91) / 820.91).toBeLessThan(0.05);
  });

  test('a level without attraction data stops the cycle instead of totalling the rest', () => {
    const levels = toastLevels();
    levels[7] = { cheese: 'gouda_cheese', odds: undefined };
    const cycle = huntCycle({ entry: 10, exit: 1, levels, base: ATTUNED_INDUCTION_BASE, charm: ENERCHI_CHARM, loot });
    expect(cycle.missing).toEqual([7]);
    expect(cycle.rows).toEqual([]);
    expect(wholeCycle(cycle).totals).toEqual({ hunts: 0, pieces: 0, fragments: 0, enerchi: 0 });
  });

  test('the trimmed data keeps every Pagoda and Training Grounds cheese and only Rift weapons', () => {
    expect(cheesesFor(catalog, LOCATION, PAGODA).map((cheese) => cheese.type)).toEqual(
      expect.arrayContaining(Object.values(SUGGESTED_CHEESE)),
    );
    expect(cheesesFor(catalog, LOCATION, TRAINING_GROUNDS).length).toBeGreaterThanOrEqual(5);
    expect([...catalog.weapons.values()].every((weapon) => weapon.powerType === 'rift')).toBe(true);
  });
});

describe('rounding and totals', () => {
  const row = (level: number, cheese: string, hunts: number, pieces: number, fragments: number, enerchi: number) => ({
    level,
    cheese,
    catchRate: 0.8,
    drain: 1,
    hunts,
    pieces,
    fragments,
    enerchi,
    loot: { [FRAGMENT]: fragments, [BRANCH]: hunts / 10 },
  });
  const cycle: Cycle = {
    rows: [
      row(9, 'rift_rumble_cheese', 37.6, 37.2, 116.4, 158.6),
      row(8, 'rift_rumble_cheese', 48.4, 48.1, 113.4, 160.4),
      row(7, 'rift_master_cheese', 71.5, 70.0000000001, 139.5, 302.5),
    ],
    missing: [],
  };

  test('totals are the sums of the rows shown', () => {
    const whole = wholeCycle(cycle);
    const sum = (key: 'hunts' | 'pieces' | 'fragments' | 'enerchi') =>
      whole.rows.reduce((total, r) => total + r[key], 0);
    expect(whole.totals).toEqual({
      hunts: sum('hunts'),
      pieces: sum('pieces'),
      fragments: sum('fragments'),
      enerchi: sum('enerchi'),
    });
    expect(whole.loot.find((item) => item.type === FRAGMENT)?.amount).toBe(whole.totals.fragments);
  });

  test('cheese is rounded up to whole pieces at each level, and the cheese list adds those up', () => {
    const whole = wholeCycle(cycle);
    expect(whole.rows.map((r) => r.pieces)).toEqual([38, 49, 70]);
    expect(whole.cheese).toEqual([
      { cheese: 'rift_rumble_cheese', pieces: 87 },
      { cheese: 'rift_master_cheese', pieces: 70 },
    ]);
  });

  test('pieces come from hunts times attraction', () => {
    const odds: Odds = { catch: 0.8, attracted: 0.85, catches: [] };
    const result = huntLevel(5, 'brie_string_cheese', odds, { fragments: 0, enerchi: 0, loot: {} }, false);
    expect(result.pieces).toBeCloseTo(result.hunts * 0.85, 9);
  });
});

describe('Enerchi balance', () => {
  test("Ulver's cycle: 1,730 short, covered by smashing whole Rift Blossom Branches", () => {
    // Required 3,600 and 1,869.56 gained (User input!M14), of which 74 is the retreat refund with 9.2 Enerchi still
    // in battery 4. Here battery 4 is hunted to empty, so the refund is 70 and the mice make up the rest. Ulver
    // smashes 17.3 of the 22.6 branches; only whole ones smash.
    const balance = enerchiBalance(10, 4, 1869.563303 - 70, 22.59492821, true);
    expect(balance.refund).toBe(70);
    expect(balance.branchesSmashed).toBe(18);
    expect(balance.net).toBeCloseTo(1869.563303 + 1800 - 3600, 6);
    expect(balance.net).toBeCloseTo(balance.refund + balance.fromMice + balance.fromBranches - balance.charge, 9);
  });

  test("the balance uses the cycle's unrounded Enerchi, not the rows rounded one by one", () => {
    const row = (level: number, enerchi: number, branches: number) => ({
      level,
      cheese: 'rift_rumble_cheese',
      catchRate: 0.8,
      drain: 1,
      hunts: 10,
      pieces: 10,
      fragments: 0,
      enerchi,
      loot: { [BRANCH]: branches },
    });
    // Each row rounds up to 33 for 99 in all; the cycle really makes 97.65.
    const cycle: Cycle = { rows: [row(3, 32.55, 0.6), row(2, 32.55, 0.6), row(1, 32.55, 0.6)], missing: [] };
    expect(wholeCycle(cycle).totals.enerchi).toBe(99);
    const balance = cycleBalance(cycle, 3, 1, true);
    expect(balance.fromMice).toBeCloseTo(97.65, 9);
    expect(balance).toEqual(enerchiBalance(3, 1, wholeCycle(cycle).exact.enerchi, 1.8, true));
    expect(balance.net).toBeCloseTo(balance.refund + 97.65 + balance.fromBranches - balance.charge, 9);
  });

  test('only the branches the cycle drops can be smashed, and none when smashing is off', () => {
    expect(enerchiBalance(10, 1, 1000, 5.9, true).branchesSmashed).toBe(5);
    expect(enerchiBalance(10, 1, 1000, 5.9, false).branchesSmashed).toBe(0);
    expect(enerchiBalance(10, 1, 4000, 30, true).branchesSmashed).toBe(0);
  });

  test('nothing to farm when the Enerchi is already there', () => {
    expect(farmEnerchi(0, 0)).toEqual({ hunts: 0, stalled: false });
    expect(farmEnerchi(-50, 4)).toEqual({ hunts: 0, stalled: false });
  });

  test('farming rounds up to whole hunts, and stalls when a hunt brings in nothing', () => {
    expect(farmEnerchi(100, 4.39598713)).toEqual({ hunts: 23, stalled: false });
    expect(farmEnerchi(100, undefined)).toEqual({ hunts: undefined, stalled: true, missing: true });
    expect(farmEnerchi(0, undefined)).toEqual({ hunts: 0, stalled: false });
    expect(farmEnerchi(100, 0)).toEqual({ hunts: undefined, stalled: true });
  });
});

describe('repairs', () => {
  test('nothing to repair at battery 10', () => {
    const repair = repairPlan(10, 10, 0, 800);
    expect(repair.rows).toEqual([]);
    expect(repair.cycles).toBe(0);
  });

  test("repair costs add up, from Toast's Frift Effects tab", () => {
    const repair = repairPlan(5, 7, 0, 100);
    expect(repair.rows.map((row) => row.level)).toEqual([6, 7]);
    expect(repair.totals).toEqual({ fragments: 290, tinyPlatinumBars: 8, riftCircuitry: 3 });
    expect(repair.cycles).toBe(3);
  });

  test('fragments on hand that cover the repair need no cycles, before anything else', () => {
    expect(repairPlan(5, 7, 290, 0)).toMatchObject({ fragmentsShort: 0, cycles: 0 });
  });

  test('a cycle that earns no fragments never reaches the repair', () => {
    expect(repairPlan(5, 7, 100, 0)).toMatchObject({ fragmentsShort: 190, cycles: undefined });
  });

  test('fragments too few to show on any level still add up to a repair', () => {
    const weak = (level: number) => ({
      level,
      cheese: 'brie_string_cheese',
      catchRate: 0.2,
      drain: 1,
      hunts: 10,
      pieces: 10,
      fragments: 0.3,
      enerchi: 0,
      loot: { [FRAGMENT]: 0.3 },
    });
    const whole = wholeCycle({ rows: [weak(3), weak(2), weak(1)], missing: [] });
    expect(whole.totals.fragments).toBe(0);
    expect(whole.exact.fragments).toBeCloseTo(0.9, 9);
    // Battery 4 costs 18 fragments, 20 cycles at 0.9 a cycle; the three rows' 0.3s sum to just under 0.9.
    const repair = repairPlan(3, 4, 0, whole.exact.fragments);
    expect(repair.totals.fragments).toBe(18);
    expect(repair.cycles).toBe(20);
  });
});

test('levels hunted run from the entry down to the exit, kept inside the battery', () => {
  expect(levelsHunted(10, 7)).toEqual([10, 9, 8, 7]);
  expect(levelsHunted(4, 6)).toEqual([4]);
  expect(levelsHunted(12, 10)).toEqual([10]);
});
