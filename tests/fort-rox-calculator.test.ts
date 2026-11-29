import { describe, expect, test } from 'bun:test';

import raw from '@/data/generated/catch-rate.json';
import itemDrops from '@/data/generated/item-drops.json';
import { buildCatalog, type RawCatchRateData } from '@/lib/catch-rate/data';
import { estimate, type Estimate } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';
import {
  NIGHT_LENGTH,
  STAGES,
  UPGRADE_COST,
  WALL_HEALTH,
  betterStep,
  damagePerHunt,
  groupNights,
  nightTotals,
  oddsFor,
  oddsFromEstimate,
  plan,
  progressPerHunt,
  resolveUpgrades,
  runNight,
  shown,
  stageTotals,
  toStep,
  type Fort,
  type LootPerMouse,
  type Odds,
  type Stage,
  type Step,
} from '@/app/fort-rox-calculator/calc';
import { fortRoxData, fortRoxLoot } from '@/app/fort-rox-calculator/data';
import type { ItemDropper } from '@/types';

const loot = fortRoxLoot((itemId) => (itemDrops as unknown as Record<string, ItemDropper[]>)[String(itemId)] ?? []);

// The sheet's cached example (Calculator and Results tabs): Wall 2, Ballista 3, Cannon 2, Moat 2, Crescent Cheese
// all night. Results!H3:I7 hold each phase's wall change and progress a hunt, as its script pasted them in.
const SHEET_PHASES: Record<Stage, { damage: number; progress: number }> = {
  Twilight: { damage: 0.8025, progress: 0.6514 },
  Midnight: { damage: 1.028625, progress: 0.4555 },
  Pitch: { damage: 1.656275, progress: 0.3994 },
  'Utter Darkness': { damage: 1.689175, progress: 0.518 },
  'First Light': { damage: 2.264775, progress: 0.5903 },
};

const sheetSteps = (): Record<Stage, Step> =>
  Object.fromEntries(
    STAGES.map((stage) => [
      stage,
      {
        catchRate: 0,
        howlite: 0,
        bloodstone: 0,
        damage: SHEET_PHASES[stage].damage,
        progress: SHEET_PHASES[stage].progress,
      },
    ]),
  ) as Record<Stage, Step>;

const flat = (step: Partial<Step>): Record<Stage, Step> =>
  Object.fromEntries(
    STAGES.map((stage) => [stage, { catchRate: 1, damage: 0, progress: 1, howlite: 0, bloodstone: 0, ...step }]),
  ) as Record<Stage, Step>;

const ODDS: Odds = {
  catch: 0,
  noAttraction: 0,
  nightmancerMiss: 0,
  nightfireMiss: 0,
  ram: 0,
  miss: 0,
  howlite: 0,
  bloodstone: 0,
};

describe('a night', () => {
  test('walks the phases as the sheet does: the wall falls in Pitch after 108.87 hunts', () => {
    // Results!C3:C5 and the Calculator's breakdown (I7:L18).
    const night = runNight(sheetSteps(), WALL_HEALTH[2]);
    expect(night.reachedDawn).toBe(false);
    expect(night.endedIn).toBe('Pitch');
    expect(night.hunts).toBeCloseTo(108.8720795, 5);
    expect(night.progress).toBeCloseTo(60.10261012, 5);
    expect(night.wallLeft).toBe(0);
    expect(night.stages.map((run) => run.hunts)).toEqual([
      expect.closeTo(53.73042677, 5),
      expect.closeTo(54.88474204, 5),
      expect.closeTo(0.2569106772, 5),
    ]);
    expect(night.stages.map((run) => run.cleared)).toEqual([true, true, false]);
  });

  test('never reports Dawn when the wall falls first, and stops listing phases it never reached', () => {
    const night = runNight(flat({ damage: 1 }), 129);
    expect(night.reachedDawn).toBe(false);
    expect(night.endedIn).toBe('First Light');
    expect(night.stages.map((run) => run.stage)).toEqual([...STAGES]);
    expect(night.stages.at(-1)?.cleared).toBe(false);

    const early = runNight(flat({ damage: 1 }), 10);
    expect(early.endedIn).toBe('Twilight');
    expect(early.stages).toHaveLength(1);
  });

  test('reaches Dawn with the wall that is left', () => {
    const night = runNight(flat({ damage: 1 }), 200);
    expect(night.reachedDawn).toBe(true);
    expect(night.endedIn).toBeUndefined();
    expect(night.hunts).toBeCloseTo(NIGHT_LENGTH);
    expect(night.wallLeft).toBeCloseTo(70);
  });

  test('ends when the wall falls on the last hunt of a phase, even if the next phases do no damage', () => {
    const steps = flat({ damage: 0, howlite: 1 });
    steps.Twilight = { ...steps.Twilight, damage: 1 };
    const night = runNight(steps, 35);
    expect(night.reachedDawn).toBe(false);
    expect(night.endedIn).toBe('Twilight');
    expect(night.wallLeft).toBe(0);
    expect(night.hunts).toBeCloseTo(35);
    expect(night.howlite).toBeCloseTo(35);
    expect(night.stages.map((run) => run.stage)).toEqual(['Twilight']);
  });

  test('says where it stalls when missed Nightmancers push it back faster than it moves', () => {
    const steps = flat({ damage: 2 });
    steps.Midnight = { ...steps.Midnight, progress: -0.2 };
    const night = runNight(steps, 100);
    expect(night.stall).toBe('pushed-back');
    expect(night.endedIn).toBe('Midnight');
    expect(night.reachedDawn).toBe(false);
    // 70 health goes in Twilight; the last 30 at 2 a hunt.
    expect(night.hunts).toBeCloseTo(35 + 15);
  });

  test('a phase that neither moves nor hurts never ends, and says so', () => {
    const steps = flat({});
    steps.Pitch = { ...steps.Pitch, progress: 0, damage: 0 };
    const night = runNight(steps, 100);
    expect(night.stall).toBe('stuck');
    expect(night.endedIn).toBe('Pitch');
    expect(night.hunts).toBe(Infinity);
  });

  test('the total row is the sum of the rows shown', () => {
    const steps = flat({ damage: 0.37, howlite: 0.333, bloodstone: 0.161 });
    const night = runNight(steps, 100);
    const totals = stageTotals(night.stages);
    expect(totals.hunts).toBe(night.stages.reduce((sum, run) => sum + shown(run.hunts), 0));
    expect(totals.howlite).toBe(night.stages.reduce((sum, run) => sum + shown(run.howlite), 0));
    expect(totals.damage).toBe(night.stages.reduce((sum, run) => sum + shown(run.damage), 0));
  });
});

describe('a hunt', () => {
  // The sheet's First Light row (Results!K11:M17): catch 0.5903, nothing attracted 0.0935, missed Nightfire 0.1878,
  // other misses 0.1285, with the Moat at 2.
  const firstLight: Odds = { ...ODDS, catch: 0.5903, noAttraction: 0.0935, nightfireMiss: 0.1878, miss: 0.1285 };

  test('matches the sheet where the Moat applies, and takes the Moat off other misses too', () => {
    // The sheet: 0.0935 × 3 + 0.1878 × 8 + 0.1285 × 3.75 = 2.264775. Its own "FTC" row takes the Moat off other
    // misses as well, which leaves 0.1285 × 1.75.
    expect(damagePerHunt(firstLight, 2, false)).toBeCloseTo(2.264775 - 0.1285 * 2, 9);
    // With no Moat, the two agree.
    expect(damagePerHunt(firstLight, 0, false)).toBeCloseTo(0.0935 * 5 + 0.1878 * 10 + 0.1285 * 3.75, 9);
  });

  test('the Shielding Charm takes misses to 3, and the Moat never heals the wall', () => {
    expect(damagePerHunt({ ...ODDS, miss: 1 }, 0, true)).toBe(3);
    expect(damagePerHunt({ ...ODDS, miss: 1 }, 3, true)).toBe(0);
    expect(damagePerHunt({ ...ODDS, noAttraction: 1 }, 3, false)).toBe(2);
  });

  test('the Battering Ram hits whether it is caught or not', () => {
    expect(damagePerHunt({ ...ODDS, catch: 0.2, ram: 0.2 }, 1, false)).toBeCloseTo(0.2 * 14);
  });

  test('every hunt moves the night on one, and a missed Nightmancer sends it back three', () => {
    expect(progressPerHunt({ ...ODDS, catch: 0.5, noAttraction: 0.5 })).toBe(1);
    expect(progressPerHunt({ ...ODDS, nightmancerMiss: 0.1 })).toBeCloseTo(0.7);
  });

  test('loot is what each caught mouse drops, and a step passes it through', () => {
    // 40 Alpha Weremice, 25 Meteorite Mystics, and 10 Nightmancers caught in 100 hunts.
    const mouse = (type: string, attraction: number, catches: number) => ({
      type,
      name: type,
      attraction,
      catchRate: catches / attraction,
      catches,
    });
    const table: LootPerMouse = {
      were_alpha: { howlite: 1, bloodstone: 0 },
      moonstone_mystic: { howlite: 0.341, bloodstone: 1.51 },
    };
    const odds = oddsFromEstimate(
      {
        mice: [mouse('were_alpha', 50, 40), mouse('moonstone_mystic', 30, 25), mouse('nightmancer', 20, 10)],
      } as Estimate,
      table,
    );
    expect(odds.catch).toBeCloseTo(0.75, 10);
    expect(odds.howlite).toBeCloseTo(0.4 * 1 + 0.25 * 0.341, 10);
    expect(odds.bloodstone).toBeCloseTo(0.25 * 1.51, 10);
    const step = toStep(odds, 0, false);
    expect(step.howlite).toBe(odds.howlite);
    expect(step.bloodstone).toBe(odds.bloodstone);
  });

  test('picks the trap that loses the least wall for the ground it covers', () => {
    const strong: Step = { catchRate: 0.9, damage: 1, progress: 1, howlite: 0, bloodstone: 0 };
    const pushedBack: Step = { catchRate: 0.95, damage: 0.5, progress: -0.1, howlite: 0, bloodstone: 0 };
    expect(
      betterStep([
        { trap: 'a', step: pushedBack },
        { trap: 'b', step: strong },
      ])?.trap,
    ).toBe('b');
    expect(
      betterStep([
        { trap: 'a', step: undefined },
        { trap: 'b', step: pushedBack },
      ])?.trap,
    ).toBe('b');
    expect(betterStep([{ trap: 'a', step: undefined }])).toBeUndefined();
  });

  test('between two traps that lose the same wall, takes the one that brings home more, then catches more', () => {
    const held: Step = { catchRate: 0.6, damage: 0, progress: 1, howlite: 0.2, bloodstone: 0.1 };
    const richer: Step = { ...held, catchRate: 0.7, howlite: 0.25 };
    const catchesMore: Step = { ...held, catchRate: 0.7 };
    expect(
      betterStep([
        { trap: 'a', step: held },
        { trap: 'b', step: richer },
      ])?.trap,
    ).toBe('b');
    expect(
      betterStep([
        { trap: 'a', step: held },
        { trap: 'b', step: catchesMore },
      ])?.trap,
    ).toBe('b');
    expect(
      betterStep([
        { trap: 'a', step: catchesMore },
        { trap: 'b', step: held },
      ])?.trap,
    ).toBe('a');
  });
});

describe('the catch rate engine at Fort Rox', () => {
  const catalog = buildCatalog(fortRoxData(raw as unknown as RawCatchRateData));
  const setup = (stage: Stage, weapon: string, ballista: number, cannon: number) => ({
    ...EMPTY_SETUP,
    location: 'fort_rox',
    stage,
    cheese: 'crescent_cheese',
    weapon,
    base: 'monkey_jade_base',
    goldenShield: true,
    extras: { ballista, cannon },
  });

  test('the Sunsilver Ballista and Energy Cannon never miss the Nightmancer or the Nightfire', () => {
    const twilight = oddsFor(catalog, setup('Twilight', 'anniversary_reaper_perch_weapon', 3, 0), loot);
    const firstLight = oddsFor(catalog, setup('First Light', 'anniversary_acronym_weapon', 0, 3), loot);
    expect(twilight?.nightmancerMiss).toBeCloseTo(0, 9);
    expect(firstLight?.nightfireMiss).toBeCloseTo(0, 9);
    expect(
      oddsFor(catalog, setup('First Light', 'anniversary_acronym_weapon', 0, 0), loot)!.nightfireMiss,
    ).toBeGreaterThan(0);
  });

  test('a Cannon catches more cosmic critters', () => {
    const without = oddsFor(catalog, setup('First Light', 'anniversary_acronym_weapon', 0, 0), loot)!;
    const withCannon = oddsFor(catalog, setup('First Light', 'anniversary_acronym_weapon', 0, 2), loot)!;
    expect(withCannon.catch).toBeGreaterThan(without.catch);
  });

  test("MHCT's drop rates cover the night mice that drop Howlite and Bloodstone", () => {
    const night = new Set<string>();
    for (const stage of STAGES) {
      for (const cheese of ['gouda_cheese', 'crescent_cheese', 'moon_cheese']) {
        const result = estimate({ ...setup(stage, 'anniversary_acronym_weapon', 1, 1), cheese }, catalog);
        for (const mouse of result?.mice ?? []) night.add(mouse.type);
      }
    }
    // The droppers the planner first shipped with, copied from MHCT in November 2026.
    const howlite = [
      'were_alpha',
      'good_supply_night',
      'wereminer',
      'werehauler',
      'arcane_summoner',
      'moonstone_golem',
    ];
    const bloodstone = ['wealthy_werewarrior', 'moonstone_mystic', 'cursed_taskmaster', 'night_watcher'];
    for (const type of [...howlite, ...bloodstone]) expect(night.has(type)).toBe(true);
    for (const type of howlite) expect(loot[type]?.howlite).toBeGreaterThan(0.1);
    for (const type of bloodstone) expect(loot[type]?.bloodstone).toBeGreaterThan(0.1);
    expect(loot.were_alpha.howlite).toBeCloseTo(1, 1);
    expect(loot.moonstone_mystic.bloodstone).toBeCloseTo(1.5, 1);
  });

  test('the early night brings Howlite and the late night brings Bloodstone, and Moon Cheese brings more', () => {
    const twilight = oddsFor(catalog, setup('Twilight', 'anniversary_reaper_perch_weapon', 1, 1), loot)!;
    const firstLight = oddsFor(catalog, setup('First Light', 'anniversary_acronym_weapon', 1, 1), loot)!;
    expect(twilight.howlite).toBeGreaterThan(0.2);
    expect(twilight.bloodstone).toBe(0);
    expect(firstLight.bloodstone).toBeGreaterThan(twilight.bloodstone);
    expect(firstLight.bloodstone).toBeGreaterThan(0.2);
    for (const stage of STAGES) {
      const trap =
        stage === 'Twilight' || stage === 'Midnight' ? 'anniversary_reaper_perch_weapon' : 'anniversary_acronym_weapon';
      const crescent = oddsFor(catalog, setup(stage, trap, 1, 1), loot)!;
      const moon = oddsFor(catalog, { ...setup(stage, trap, 1, 1), cheese: 'moon_cheese' }, loot)!;
      expect(moon.howlite / moon.catch).toBeGreaterThan(crescent.howlite / crescent.catch);
    }
  });

  test('every night phase has Gouda, Crescent, and Moon Cheese data', () => {
    for (const stage of STAGES) {
      for (const cheese of ['gouda_cheese', 'crescent_cheese', 'moon_cheese']) {
        expect(oddsFor(catalog, { ...setup(stage, 'anniversary_acronym_weapon', 1, 1), cheese }, loot)).toBeDefined();
      }
    }
  });
});

describe('the upgrade plan', () => {
  const fort: Fort = { wall: 1, ballista: 0, cannon: 0, moat: 0 };
  const steady = flat({ damage: 1, howlite: 0.5, bloodstone: 0.2 });

  test('uses the game’s costs since the 2022 rebalance, Bloodstone included for the bigger walls', () => {
    expect(UPGRADE_COST.wall[2]).toMatchObject({ howlite: 8, bloodstone: 0 });
    expect(UPGRADE_COST.wall[3]).toMatchObject({ howlite: 35, bloodstone: 15 });
    expect(UPGRADE_COST.wall[4]).toMatchObject({ howlite: 120, bloodstone: 60, gold: 128_000 });
    expect(UPGRADE_COST.ballista[3]).toMatchObject({ howlite: 70, bloodstone: 20 });
    expect(UPGRADE_COST.cannon[3]).toMatchObject({ howlite: 40, bloodstone: 50 });
    expect(UPGRADE_COST.moat[2]).toMatchObject({ howlite: 30, bloodstone: 2 });
  });

  test('turns an order into levels and skips what is already at the top', () => {
    const { upgrades, beyondMax } = resolveUpgrades({ ...fort, ballista: 2 }, ['ballista', 'ballista', 'moat']);
    expect(upgrades.map((upgrade) => `${upgrade.part}${upgrade.level}`)).toEqual(['ballista3', 'moat1']);
    expect(beyondMax).toEqual([1]);
  });

  test('a goal the inventory already meets takes no hunts and leaves nothing to farm', () => {
    const result = plan({
      fort,
      inventory: { howlite: 100, bloodstone: 10 },
      order: ['ballista', 'moat', 'ballista'],
      stepsFor: () => steady,
    });
    expect(result.complete).toBe(true);
    expect(result.nights).toEqual([]);
    expect(nightTotals(result.nights).hunts).toBe(0);
    expect(result.short).toEqual({ howlite: 0, bloodstone: 0 });
    expect(result.boughtNow).toHaveLength(3);

    const nothing = plan({ fort, inventory: { howlite: 0, bloodstone: 0 }, order: [], stepsFor: () => steady });
    expect(nothing.complete).toBe(true);
    expect(nothing.cost).toEqual({ howlite: 0, bloodstone: 0, gold: 0 });
  });

  test('buys in order after each night, and the totals are the nights added up', () => {
    const result = plan({
      fort,
      inventory: { howlite: 0, bloodstone: 0 },
      order: ['ballista', 'moat', 'cannon'],
      stepsFor: () => steady,
    });
    expect(result.stall).toBeUndefined();
    expect(result.boughtNow).toEqual([]);
    const bought = result.nights.flatMap((row) => row.bought.map((upgrade) => upgrade.part));
    expect(bought).toEqual(['ballista', 'moat', 'cannon']);
    expect(result.fort).toMatchObject({ ballista: 1, moat: 1, cannon: 1 });
    const totals = nightTotals(result.nights);
    expect(totals.hunts).toBe(shown(result.nights.reduce((sum, row) => sum + row.night.hunts, 0)));
    expect(totals.howlite).toBe(shown(result.nights.reduce((sum, row) => sum + row.night.howlite, 0)));
    expect(totals.repair).toBe(result.nights.reduce((sum, row) => sum + row.repair, 0));
    // A 50 health wall that falls each night: the first night starts full, every one after needs 50 pieces.
    expect(result.nights[0].repair).toBe(0);
    expect(result.nights.slice(1).every((row) => row.repair === 50)).toBe(true);
  });

  test('the totals never show less loot than the plan spent', () => {
    // 0.4 Bloodstone a night rounds to 0 on every row, but 13 nights of it pay for the Small Cannon.
    const result = plan({
      fort,
      inventory: { howlite: 100, bloodstone: 0 },
      order: ['cannon'],
      stepsFor: () => flat({ damage: 0.1, howlite: 0, bloodstone: 0.4 / NIGHT_LENGTH }),
    });
    expect(result.stall).toBeUndefined();
    expect(result.nights).toHaveLength(13);
    expect(result.nights.every((row) => shown(row.night.bloodstone) === 0)).toBe(true);
    expect(nightTotals(result.nights).bloodstone).toBe(5);
  });

  test('folds runs of identical nights that buy nothing into one row', () => {
    const result = plan({
      fort,
      health: 20,
      inventory: { howlite: 0, bloodstone: 0 },
      order: ['ballista', 'moat'],
      stepsFor: () => flat({ damage: 1, howlite: 0.01 }),
    });
    const groups = groupNights(result.nights);
    // Half a Howlite a night: the Basic Ballista on night 2, the Small Moat on night 12.
    expect(groups.map((group) => [group.row.index, group.last])).toEqual([
      [1, 1],
      [2, 2],
      [3, 11],
      [12, 12],
    ]);
    expect(groups.reduce((sum, group) => sum + group.count, 0)).toBe(result.nights.length);
    expect(groups.length).toBeLessThan(result.nights.length);
    for (const group of groups) {
      expect(group.last - group.row.index + 1).toBe(group.count);
      if (group.count > 1) expect(group.row.bought).toEqual([]);
    }
    // Every night that buys something keeps its own row.
    const buying = result.nights.filter((row) => row.bought.length > 0).map((row) => row.index);
    expect(groups.filter((group) => group.row.bought.length > 0).map((group) => group.row.index)).toEqual(buying);
    // The first night starts part repaired, so it doesn't join the nights after it.
    expect(groups[0].count).toBe(1);
  });

  test('repairs are whole Meteorite Pieces, rounded up', () => {
    const result = plan({
      fort,
      health: 20.4,
      inventory: { howlite: 0, bloodstone: 0 },
      order: ['ballista'],
      stepsFor: () => steady,
    });
    expect(result.nights[0].repair).toBe(30);
  });

  test('a wall bought before the first night needs its extra health repaired, typed or blank', () => {
    const input = {
      fort,
      inventory: { howlite: UPGRADE_COST.wall[2].howlite, bloodstone: 0 },
      order: ['wall', 'ballista'] as const,
      stepsFor: () => steady,
    };
    const blank = plan(input);
    const typed = plan({ ...input, health: WALL_HEALTH[1] });
    expect(blank.boughtNow.map((upgrade) => upgrade.part)).toEqual(['wall']);
    expect(blank.nights[0].fort.wall).toBe(2);
    expect(blank.nights[0].repair).toBe(WALL_HEALTH[2] - WALL_HEALTH[1]);
    expect(typed.nights[0].repair).toBe(blank.nights[0].repair);
  });

  test('upgrades already built do the fort good on the next night', () => {
    const seen: Fort[] = [];
    plan({
      fort,
      inventory: { howlite: 1, bloodstone: 0 },
      order: ['ballista', 'ballista'],
      stepsFor: (levels) => {
        seen.push({ ...levels });
        return steady;
      },
    });
    expect(seen[0].ballista).toBe(1);
  });

  test('says which upgrade stalls when the nights never bring in what it needs', () => {
    // Nights that die in Twilight with Gouda bring home no Bloodstone, and the Small Cannon needs 5.
    const result = plan({
      fort,
      inventory: { howlite: 100, bloodstone: 0 },
      order: ['cannon'],
      stepsFor: () => flat({ damage: 10, howlite: 0.1, bloodstone: 0 }),
    });
    expect(result.stall?.upgrade.name).toBe('Small Cannon');
    expect(result.stall?.short).toEqual(['bloodstone']);
    expect(result.stall?.night.endedIn).toBe('Twilight');
    expect(result.nights).toEqual([]);
  });

  test('gives up rather than counting nights forever', () => {
    const result = plan({
      fort,
      inventory: { howlite: 0, bloodstone: 0 },
      order: ['wall', 'wall', 'wall'],
      stepsFor: () => flat({ damage: 10, howlite: 0.0001, bloodstone: 0.0001 }),
      maxNights: 20,
    });
    expect(result.stall).toBeDefined();
    expect(result.nights).toHaveLength(20);
  });
});
