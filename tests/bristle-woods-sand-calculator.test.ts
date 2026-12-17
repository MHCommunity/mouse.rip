import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import setupLoot from '@/data/generated/setup-loot.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import {
  ACOLYTE,
  ANTISKELE,
  BOXES,
  START,
  VACUUM_LOOT,
  acolyteAttraction,
  acolyteSandAfterCharge,
  boxFor,
  catchHunts,
  catchWith,
  chargeHunts,
  drainHunts,
  gearOdds,
  lootPerCatch,
  lootPerHunt,
  plan,
  runFrom,
  whole,
  withLoot,
  type ChargingLoot,
  type Gear,
  type PlanInput,
  type StepKey,
  type StepOdds,
} from '@/app/bristle-woods-sand-calculator/calc';
import { CHAMBERS, CHEESE, LOCATION, chargingLoot, sandCalculatorData } from '@/app/bristle-woods-sand-calculator/data';
import type { SetupLoot } from '@/types';

// The expected numbers are the cached values in Toast's Sand Calculator, where its logic holds up.

// The sheet's Loot tab (Loot!B5:C9): MHCT's Rift loot per catch while charging, from 71,874 catches.
const SHEET_LOOT: ChargingLoot = [
  { type: 'rift_clockwork_cog_stat_item', perCatch: 0.00313, dropChance: 0.0006 },
  { type: 'rift_quantum_quartz_stat_item', perCatch: 0.257, dropChance: 0.1146 },
  { type: 'rift_sprocket_stat_item', perCatch: 1.44, dropChance: 0.731 },
  { type: 'rift_hourglass_sand_stat_item', perCatch: 0.23, dropChance: 0.1717 },
  { type: 'runic_string_cheese_potion', perCatch: 0.547, dropChance: 0.3146 },
];

describe("the sheet's loot table", () => {
  test("loot per catch without Quantum Quartz is the sum of the Loot tab's Qty / Catch (Loot!C5:C9)", () => {
    expect(lootPerCatch(SHEET_LOOT, false, false)).toBeCloseTo(0.00313 + 0.257 + 1.44 + 0.23 + 0.547, 9);
  });

  test('loot per catch with Quantum Quartz matches Loot!C10', () => {
    expect(lootPerCatch(SHEET_LOOT, true, false)).toBeCloseTo(3.80963, 9);
  });

  test("loot per hunt without Quantum Quartz matches Loot!D5:D9 at the sheet's 0.866 catches a hunt", () => {
    const cached = 0.002711570373 + 0.2226433181 + 1.247495635 + 0.199252775 + 0.4738750779;
    expect(lootPerHunt(SHEET_LOOT, 0.866316413, false, false)).toBeCloseTo(cached, 8);
  });

  test('a vacuum charm adds 0.87 a catch (Loot!C14), doubled by Quantum Quartz', () => {
    expect(
      lootPerHunt(SHEET_LOOT, 0.866316413, false, true) - lootPerHunt(SHEET_LOOT, 0.866316413, false, false),
    ).toBeCloseTo(VACUUM_LOOT * 0.866316413, 9);
    expect(lootPerCatch(SHEET_LOOT, true, true) - lootPerCatch(SHEET_LOOT, true, false)).toBeCloseTo(
      2 * VACUUM_LOOT,
      9,
    );
  });

  test("MHCT's current loot while charging is close to the sheet's", () => {
    const current = chargingLoot((setupLoot as Record<string, { setups: SetupLoot[] }>)[LOCATION].setups);
    const total = (table: ChargingLoot) => table.reduce((sum, item) => sum + item.perCatch, 0);
    expect(total(current)).toBeGreaterThan(total(SHEET_LOOT) * 0.85);
    expect(total(current)).toBeLessThan(total(SHEET_LOOT) * 1.15);
    for (const item of SHEET_LOOT.slice(1)) {
      const now = current.find((row) => row.type === item.type)!;
      expect(now.perCatch).toBeGreaterThan(item.perCatch * 0.75);
      expect(now.perCatch).toBeLessThan(item.perCatch * 1.25);
    }
  });

  test("Quantum Quartz's extra drops are scaled by catches a hunt, unlike Loot!D10", () => {
    const catches = 0.5;
    expect(lootPerHunt(SHEET_LOOT, catches, true, false)).toBeCloseTo(catches * 3.80963, 9);
  });
});

describe("the sheet's three steps (Results tab)", () => {
  test('charging takes loot needed over loot a hunt (Results!C6)', () => {
    expect(chargeHunts(0, 4.99)).toBeCloseTo(20.04008016, 7);
  });

  test("draining takes the Acolyte's sand over the catch rate (Results!C13)", () => {
    expect(drainHunts(20.04008016, 0.8663)).toBeCloseTo(23.13295644, 7);
  });

  test('catching takes one over attraction times catch rate (Results!C21)', () => {
    expect(catchHunts(0.5, 0.5444)).toBeCloseTo(3.673769287, 8);
  });

  test('the Absolute Acolyte shows up on half the hunts with a Rift Antiskele Charm and 40% without (Results!C19)', () => {
    expect(acolyteAttraction(ANTISKELE)).toBe(0.5);
    expect(acolyteAttraction('rift_vacuum_trinket')).toBe(0.4);
    expect(acolyteAttraction('')).toBe(0.4);
  });

  test('every charging hunt gives the Absolute Acolyte a sand, as on the sheet', () => {
    expect(acolyteSandAfterCharge(0, 17)).toBe(17);
    expect(acolyteSandAfterCharge(5, 1)).toBe(6);
    expect(acolyteSandAfterCharge(0, 0)).toBe(0);
  });

  test('a charged Obelisk needs no more hunts', () => {
    expect(chargeHunts(100, 4.99)).toBe(0);
    expect(chargeHunts(100, 0)).toBe(0);
  });
});

describe('box tiers', () => {
  test('each catch number drops its box', () => {
    expect(boxFor(1).name).toBe('Mysterious Rift Box');
    expect(boxFor(9).name).toBe('Mysterious Rift Box');
    expect(boxFor(10).name).toBe('Mysterious Bronze Rift Box');
    expect(boxFor(99).name).toBe('Mysterious Bronze Rift Box');
    expect(boxFor(100).name).toBe('Mysterious Silver Rift Box');
    expect(boxFor(500).name).toBe('Mysterious Gold Rift Box');
    expect(BOXES.map((box) => box.from)).toEqual([1, 10, 100, 500]);
  });
});

// Odds close to the sheet's own setup: 0.866 catches a hunt, no Portal Paladins, and the Absolute Acolyte at 50%
// attraction and 54.4% catch rate.
const SHEET_STEPS: Record<StepKey, StepOdds> = {
  charge: { catches: 0.866316413, paladinMisses: 0, lootPerCatch: lootPerCatch(SHEET_LOOT, true, true) },
  drain: { catches: 0.8663, paladinMisses: 0 },
  catch: { catches: 0.8, paladinMisses: 0, acolyteChance: 0.5 * 0.5444 },
};

const input = (changes: Partial<PlanInput> = {}): PlanInput => ({
  steps: SHEET_STEPS,
  progress: START,
  sand: 1000,
  catches: 0,
  goal: 1,
  ...changes,
});

const ok = (result: ReturnType<typeof plan>) => {
  if (result.status !== 'ok') throw new Error(`expected a plan, got ${result.status}`);
  return result;
};

describe('plan', () => {
  test('a goal already reached needs no hunts, before anything is simulated', () => {
    // Odds that would stall every step: the planner mustn't look at them.
    const dead: Record<StepKey, StepOdds> = {
      charge: { catches: 0, paladinMisses: 0, lootPerCatch: 0 },
      drain: { catches: 0, paladinMisses: 0 },
      catch: { catches: 0, paladinMisses: 0, acolyteChance: 0 },
    };
    expect(plan(input({ steps: dead, catches: 10, goal: 10 }))).toEqual({ status: 'done', catches: 10, goal: 10 });
    expect(plan(input({ steps: dead, catches: 600, goal: 500 })).status).toBe('done');
  });

  test('hunts and sand are whole numbers, rounded up for each step', () => {
    const result = ok(plan(input()));
    for (const row of result.thisRun.rows) {
      expect(Number.isInteger(row.hunts)).toBe(true);
      expect(Number.isInteger(row.sand)).toBe(true);
    }
    const perHunt = 0.866316413 * lootPerCatch(SHEET_LOOT, true, true);
    expect(result.thisRun.rows[0].hunts).toBe(Math.ceil(100 / perHunt));
    expect(result.thisRun.rows[2].hunts).toBe(4);
    expect(whole(3.0000000001)).toBe(3);
    expect(whole(3.2)).toBe(4);
    expect(whole(0)).toBe(0);
  });

  test('totals are the sum of the rows shown', () => {
    const result = ok(plan(input({ catches: 3, goal: 10 })));
    const thisRun = result.thisRun.rows.filter((row) => row.hunts > 0);
    expect(result.moreRuns).toBe(6);
    expect(result.totalHunts).toBe(
      thisRun.reduce((sum, row) => sum + row.hunts, 0) + result.moreRuns * result.fullRun!.hunts,
    );
    expect(result.totalSand).toBe(
      thisRun.reduce((sum, row) => sum + row.sand, 0) + result.moreRuns * result.fullRun!.sand,
    );
    expect(result.fullRun!.sand).toBe(result.fullRun!.rows.reduce((sum, row) => sum + row.sand, 0));
  });

  test('Portal Paladins that get away cost extra sand, not extra hunts', () => {
    const steps = { ...SHEET_STEPS, drain: { ...SHEET_STEPS.drain, paladinMisses: 0.2 } };
    const result = ok(plan(input({ steps })));
    const drain = result.thisRun.rows[1];
    expect(drain.sand).toBe(whole((result.thisRun.acolyteSand / 0.8663) * 1.2));
    expect(drain.sand).toBeGreaterThan(drain.hunts);
  });

  test('progress already made shortens the run', () => {
    const fresh = ok(plan(input()));
    const charged = ok(plan(input({ progress: { obelisk: 100, acolyteSand: 10 } })));
    expect(charged.thisRun.rows[0].hunts).toBe(0);
    expect(charged.thisRun.rows[1].hunts).toBe(whole(10 / 0.8663));
    expect(charged.totalSand).toBeLessThan(fresh.totalSand);
    const drained = ok(plan(input({ progress: { obelisk: 100, acolyteSand: 0 } })));
    expect(drained.thisRun.rows.map((row) => row.hunts)).toEqual([0, 0, 4]);
  });

  test('enough sand reaches the goal with nothing short', () => {
    const result = ok(plan(input({ sand: 1000 })));
    expect(result.short).toBe(0);
    expect(result.reached).toBe(1);
    expect(result.shortfall).toBeUndefined();
  });

  test('sand that covers the average catch still gives a chance, not a sure catch', () => {
    const atCatch = { progress: { obelisk: 100, acolyteSand: 0 } };
    const result = ok(plan(input({ ...atCatch, sand: 10 })));
    expect(result.short).toBe(0);
    const hunts = Math.floor(10 / (1 + SHEET_STEPS.catch.paladinMisses));
    expect(result.atCatch?.hunts).toBe(hunts);
    expect(result.atCatch?.catchChance).toBeCloseTo(1 - (1 - 0.5 * 0.5444) ** hunts, 9);
    expect(result.atCatch?.catchChance).toBeLessThan(1);
    // Not at the catch yet, or the goal is further runs away: the chance isn't this sand's alone to give.
    expect(ok(plan(input({ sand: 1000 }))).atCatch).toBeUndefined();
    expect(ok(plan(input({ ...atCatch, sand: 1000, goal: 3 }))).atCatch).toBeUndefined();
  });

  test('1 Time Sand at the catch still buys a hunt when a Portal Paladin could steal another', () => {
    const steps = { ...SHEET_STEPS, catch: { ...SHEET_STEPS.catch, paladinMisses: 0.2 } };
    const a = steps.catch.acolyteChance ?? 0;
    const result = ok(plan(input({ steps, progress: { obelisk: 100, acolyteSand: 0 }, sand: 1 })));
    expect(result.shortfall?.step).toBe('catch');
    if (result.shortfall?.step === 'catch') {
      expect(result.shortfall.huntsLeft).toBe(1);
      expect(result.shortfall.catchChance).toBeCloseTo(a, 9);
    }
    // 2 sand: a catch, or a theft that leaves none, or a plain miss and one more hunt.
    expect(catchWith(steps.catch, 2).catchChance).toBeCloseTo(a + (1 - a - 0.2) * a, 9);
    expect(catchWith(steps.catch, 0)).toEqual({ hunts: 0, catchChance: 0 });
    // Without Portal Paladins every sand is one hunt.
    expect(catchWith(SHEET_STEPS.catch, 5).catchChance).toBeCloseTo(1 - (1 - a) ** 5, 9);
  });

  test('sand that runs out while charging reports the charge and no catch', () => {
    const result = ok(plan(input({ sand: 10 })));
    expect(result.reached).toBe(0);
    expect(result.short).toBe(result.totalSand - 10);
    expect(result.shortfall?.step).toBe('charge');
    if (result.shortfall?.step === 'charge') {
      expect(result.shortfall.obelisk).toBeLessThan(100);
      expect(result.shortfall.obelisk).toBe(Math.floor(10 * 0.866316413 * lootPerCatch(SHEET_LOOT, true, true)));
    }
  });

  test('sand that runs out while draining never reports the Absolute Acolyte as drained', () => {
    const run = runFrom(SHEET_STEPS, START);
    if ('stalled' in run) throw new Error('stalled');
    const chargeSand = run.rows[0].sand;
    const drainSand = run.rows[1].sand;
    // Every amount of sand that covers charging but not draining, right up to one short.
    for (let sand = chargeSand; sand < chargeSand + drainSand; sand++) {
      const result = ok(plan(input({ sand })));
      expect(result.reached).toBe(0);
      expect(result.shortfall?.step).toBe('drain');
      if (result.shortfall?.step === 'drain') expect(result.shortfall.acolyteSand).toBeGreaterThanOrEqual(1);
    }
  });

  test('sand that runs out at the Absolute Acolyte gives a chance, not a catch', () => {
    const run = runFrom(SHEET_STEPS, START);
    if ('stalled' in run) throw new Error('stalled');
    const result = ok(plan(input({ sand: run.sand - 1 })));
    expect(result.reached).toBe(0);
    expect(result.shortfall?.step).toBe('catch');
    if (result.shortfall?.step === 'catch') {
      expect(result.shortfall.huntsLeft).toBe(run.rows[2].hunts - 1);
      expect(result.shortfall.catchChance).toBeCloseTo(1 - (1 - 0.5 * 0.5444) ** (run.rows[2].hunts - 1), 9);
      expect(result.shortfall.catchChance).toBeLessThan(1);
    }
  });

  test("a box tier the sand doesn't cover is not reached", () => {
    const result = ok(plan(input({ catches: 0, goal: 10, sand: 300 })));
    expect(result.short).toBeGreaterThan(0);
    expect(result.reached).toBeLessThan(10);
    expect(result.reached).toBe(1 + Math.floor((300 - result.thisRun.sand) / result.fullRun!.sand));
    expect(result.shortfall).toBeDefined();
  });

  test('sand one short of a box tier still falls short of it', () => {
    const exact = ok(plan(input({ catches: 5, goal: 10, sand: 0 })));
    const result = ok(plan(input({ catches: 5, goal: 10, sand: exact.totalSand - 1 })));
    expect(result.reached).toBe(9);
    expect(result.short).toBe(1);
    const enough = ok(plan(input({ catches: 5, goal: 10, sand: exact.totalSand })));
    expect(enough.reached).toBe(10);
    expect(enough.short).toBe(0);
  });

  test("a step that can't finish is named instead of totalled", () => {
    const charge = { ...SHEET_STEPS, charge: { ...SHEET_STEPS.charge, catches: 0 } };
    expect(plan(input({ steps: charge }))).toEqual({ status: 'stalled', step: 'charge' });
    const drain = { ...SHEET_STEPS, drain: { ...SHEET_STEPS.drain, catches: 0 } };
    expect(plan(input({ steps: drain }))).toEqual({ status: 'stalled', step: 'drain' });
    const catching = { ...SHEET_STEPS, catch: { ...SHEET_STEPS.catch, acolyteChance: 0 } };
    expect(plan(input({ steps: catching }))).toEqual({ status: 'stalled', step: 'catch' });
  });

  test('a charged Obelisk with no catches still stalls on a later run, which a box tier needs', () => {
    const drain = { ...SHEET_STEPS, charge: { ...SHEET_STEPS.charge, catches: 0 } };
    // This run's Obelisk is full and the Acolyte drained, but the next run can't charge.
    const result = plan(input({ steps: drain, progress: { obelisk: 100, acolyteSand: 0 }, goal: 2 }));
    expect(result).toEqual({ status: 'stalled', step: 'charge' });
    const one = plan(input({ steps: drain, progress: { obelisk: 100, acolyteSand: 0 }, goal: 1 }));
    expect(one.status).toBe('ok');
  });
});

describe("with the site's catch rates", () => {
  const data = sandCalculatorData(raw as unknown as RawCatchRateData);
  const catalog = buildCatalog(data);
  const gear: Gear = {
    weapon: 'multi_crystal_laser_weapon',
    base: 'furoma_rift_energy_upgraded_base',
    charms: { charge: 'rift_vacuum_trinket', drain: 'rift_vacuum_trinket', catch: ANTISKELE },
    goldenShield: true,
    riftstalker: true,
    bonusPower: 0,
    bonusLuck: 0,
    umbraFloor: 0,
    chamber: "Acolyte (Paladin's Bane)",
  };

  test('every chamber has a population', () => {
    for (const chamber of CHAMBERS) {
      expect(catalog.populations.some((population) => population.stage === chamber.stage)).toBe(true);
    }
  });

  test('regional gear applies auras and the Rift page to each step', () => {
    const boosted = gearOdds(catalog, { ...gear, bonuses: ['chrome', 'valour'], dragonsMight: true });
    const manual = gearOdds(catalog, { ...gear, bonusLuck: 5, bonusPower: 30 });
    expect(boosted).toBeDefined();
    expect(boosted).toEqual(manual);
    expect(boosted).not.toEqual(gearOdds(catalog, gear));
  });

  test('the Absolute Acolyte is never caught while he has sand', () => {
    const odds = gearOdds(catalog, gear);
    expect(odds).toBeDefined();
    // The drain rate is the other mice only, below what the estimator gives with him catchable.
    const setup = {
      ...EMPTY_SETUP,
      location: LOCATION,
      stage: gear.chamber,
      cheese: CHEESE,
      weapon: gear.weapon,
      base: gear.base,
      charm: gear.charms.drain,
      goldenShield: true,
      riftstalker: true,
    };
    const catchable = estimate({ ...setup, extras: { acolyteSand: false } }, catalog)!;
    const acolyte = catchable.mice.find((mouse) => mouse.type === ACOLYTE)!;
    expect(acolyte.catches).toBeGreaterThan(0);
    expect(odds!.drain.catches).toBeCloseTo(catchable.overall.catches / 100 - acolyte.catches / 100, 9);
    expect(odds!.catch.acolyteChance).toBeGreaterThan(0);
    expect(odds!.catch.acolyteChance).toBeLessThanOrEqual(0.5);
    expect(catalog.mice.has(ACOLYTE)).toBe(true);
  });

  test("Paladin's Bane means no Portal Paladins and no stolen sand", () => {
    const bane = gearOdds(catalog, gear)!;
    expect(bane.charge.paladinMisses).toBe(0);
    const paladins = gearOdds(catalog, { ...gear, chamber: 'Acolyte' })!;
    expect(paladins.charge.paladinMisses).toBeGreaterThan(0);
  });

  test('Quantum Quartz changes the loot, not the catch rates', () => {
    const odds = gearOdds(catalog, gear)!;
    const on = withLoot(odds, SHEET_LOOT, true, gear.charms.charge);
    const off = withLoot(odds, SHEET_LOOT, false, gear.charms.charge);
    expect(on.charge.catches).toBe(off.charge.catches);
    expect(on.charge.lootPerCatch).toBeCloseTo(lootPerCatch(SHEET_LOOT, true, true), 9);
    expect(off.charge.lootPerCatch).toBeCloseTo(lootPerCatch(SHEET_LOOT, false, true), 9);
  });

  test("a run lands near the guide's 18 to 22 hunts to charge", () => {
    const steps = withLoot(gearOdds(catalog, gear)!, SHEET_LOOT, true, gear.charms.charge);
    const result = ok(plan({ steps, progress: START, sand: 40, catches: 0, goal: 1 }));
    expect(result.thisRun.rows[0].hunts).toBeGreaterThanOrEqual(15);
    expect(result.thisRun.rows[0].hunts).toBeLessThanOrEqual(25);
  });

  test('no trap, no odds', () => {
    expect(gearOdds(catalog, { ...gear, weapon: '' })).toBeUndefined();
  });
});
