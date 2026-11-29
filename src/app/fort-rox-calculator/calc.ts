// Fort Rox night planner: how far a night gets before the wall falls, what it brings home, and how many nights an
// upgrade plan takes.
//
// Ported from Toast's "Fort Rox Calculator" spreadsheet (v2.0.3, January 2021). The night is five phases of
// 35, 25, 10, 25, and 35 hunts. Every hunt that doesn't catch its mouse knocks the wall down: 5 for a hunt that
// attracts nothing, 10 for a missed Nightfire, and 3.75 on average for any other miss (3 when nothing is stolen,
// 5 when something is; the Shielding Charm stops the stealing, so 3). The Moat takes 1, 2, or 3 off every hit. A
// missed Nightmancer pushes the night back 3 hunts. The night ends at Dawn or when the wall reaches 0. The "Run"
// tab then repeats nights, buying the next upgrade on the list whenever the Howlite and Bloodstone are there.
//
// Where this departs from the sheet:
//
// - Night progress counts hunts, not catches. The sheet advances the night by the catch rate each hunt, but the
//   game counts every hunt (Larry's tips: "The night lasts 130 hunts"), and a missed Nightmancer sends the night
//   back 3 from wherever that hunt left it.
// - The Moat reduces every hit. The sheet takes it off misses that attract nothing and missed Nightfires, but its
//   "FTC" row for other misses (-3.5 + Moat) goes unused, and the formula it uses instead ignores the Moat. The
//   in-game Moat text says it "reduces damage your wall receives".
// - The Battering Ram, which hits for 15 whether caught or not, is counted. The sheet only plans Crescent, where
//   the Ram never shows up; Gouda draws it.
// - Upgrade costs are the game's current ones. The sheet has the costs from before the November 2022 rebalance,
//   and its table leaves out the Bloodstone the Blood Bastion and Moonbeam Fortress walls take.
// - Howlite and Bloodstone come from what each mouse drops and how many of each the setup catches, on current
//   MHCT drop rates. The sheet has one figure a catch for each cheese and phase, recorded before the rebalance
//   changed the drop tables.
// - One charm for the whole night, but a cheese for each phase. The sheet takes a charm for each phase too.
// - The trap for each phase is whichever of the two goes further on the wall: the least damage for each step of
//   progress. The sheet's script picks one but doesn't say how.
// - Upgrades are bought in the order given, and one that can't be afforded holds up the ones after it, as the
//   sheet's script does. Each night starts with the wall repaired to full, and the plan counts the Meteorite Pieces
//   that takes (one a point of health), which the sheet leaves out.
// - The sheet's script runs a fixed number of nights. This stops once the list is bought, says which upgrade it
//   stalls on if the nights never bring in what it needs, and says which phase stops a night that can't move
//   forward.

import { estimate, type Estimate, type Setup } from '@/lib/catch-rate/engine';
import type { Catalog } from '@/lib/catch-rate/data';

export const STAGES = ['Twilight', 'Midnight', 'Pitch', 'Utter Darkness', 'First Light'] as const;
export type Stage = (typeof STAGES)[number];

/** Hunts in each phase of the night. */
export const STAGE_LENGTH: Record<Stage, number> = {
  Twilight: 35,
  Midnight: 25,
  Pitch: 10,
  'Utter Darkness': 25,
  'First Light': 35,
};
export const NIGHT_LENGTH = STAGES.reduce((sum, stage) => sum + STAGE_LENGTH[stage], 0);

/** What each kind of hunt does to the wall, before the Moat. */
export const DAMAGE = {
  noAttraction: 5,
  /** Any miss but the Nightfire, averaged over the 3 and 5 point kinds as the sheet does. */
  miss: 3.75,
  /** A miss with the Shielding Charm, which stops the 5 point kind. */
  shieldedMiss: 3,
  nightfireMiss: 10,
  /** The Battering Ram hits whether it's caught or not. */
  ram: 15,
} as const;

/** How far a missed Nightmancer sends the night back. */
export const NIGHTMANCER_PUSHBACK = 3;

export const SHIELDING_CHARM = 'shielding_trinket';
export const NIGHTMANCER = 'nightmancer';
export const NIGHTFIRE = 'nightfire_wallbreak';
export const BATTERING_RAM = 'battering_ram_night';

export const CHEESES = ['gouda_cheese', 'crescent_cheese', 'moon_cheese'] as const;
export type Cheese = (typeof CHEESES)[number];

export const CHEESE_NAME: Record<Cheese, string> = {
  gouda_cheese: 'Gouda',
  crescent_cheese: 'Crescent Cheese',
  moon_cheese: 'Moon Cheese',
};

interface Loot {
  howlite: number;
  bloodstone: number;
}

/**
 * Howlite and Bloodstone per catch for each night mouse that drops them: drop chance times average quantity, from
 * MHCT's Fort Rox records by way of api.mouse.rip (November 2026). A mouse that isn't listed drops neither.
 */
export const LOOT_PER_MOUSE: Record<string, Loot> = {
  were_alpha: { howlite: 1, bloodstone: 0 },
  good_supply_night: { howlite: 2, bloodstone: 0 },
  wereminer: { howlite: 0.5, bloodstone: 0 },
  mischievous_wereminer: { howlite: 0.327, bloodstone: 0 },
  werehauler: { howlite: 0.236, bloodstone: 0 },
  wealthy_werewarrior: { howlite: 0, bloodstone: 0.579 },
  arcane_summoner: { howlite: 2.49, bloodstone: 1 },
  moonstone_slinger: { howlite: 0.531, bloodstone: 0.286 },
  moonstone_golem: { howlite: 0.408, bloodstone: 0.502 },
  moonstone_mystic: { howlite: 0.341, bloodstone: 1.51 },
  cursed_taskmaster: { howlite: 0, bloodstone: 0.82 },
  night_watcher: { howlite: 0, bloodstone: 0.261 },
};

export const PARTS = ['wall', 'ballista', 'cannon', 'moat'] as const;
export type Part = (typeof PARTS)[number];

export const PART_NAME: Record<Part, string> = { wall: 'Wall', ballista: 'Ballista', cannon: 'Cannon', moat: 'Moat' };

export interface Fort {
  /** 1 to 4: the fort needs a wall before you can defend it. */
  wall: number;
  ballista: number;
  cannon: number;
  moat: number;
}

export const MIN_LEVEL: Record<Part, number> = { wall: 1, ballista: 0, cannon: 0, moat: 0 };
export const MAX_LEVEL: Record<Part, number> = { wall: 4, ballista: 3, cannon: 3, moat: 3 };

/** The wall's health at each level. */
export const WALL_HEALTH = [0, 50, 100, 200, 350] as const;

export interface Cost {
  howlite: number;
  bloodstone: number;
  gold: number;
}

/**
 * What each level costs, keyed by the level bought: the game's costs since its November 2022 Fort Rox rebalance, as
 * its upgrade panel and MHWiki both list them. The sheet predates that update and has the older, higher ones.
 */
export const UPGRADE_COST: Record<Part, Record<number, Cost & { name: string }>> = {
  wall: {
    2: { name: 'Howlite Wall', howlite: 8, bloodstone: 0, gold: 45_000 },
    3: { name: 'Blood Bastion', howlite: 35, bloodstone: 15, gold: 98_000 },
    4: { name: 'Moonbeam Fortress', howlite: 120, bloodstone: 60, gold: 128_000 },
  },
  ballista: {
    1: { name: 'Basic Ballista', howlite: 1, bloodstone: 0, gold: 30_000 },
    2: { name: 'Silver Ballista', howlite: 20, bloodstone: 0, gold: 45_000 },
    3: { name: 'Sunsilver Ballista', howlite: 70, bloodstone: 20, gold: 98_000 },
  },
  cannon: {
    1: { name: 'Small Cannon', howlite: 15, bloodstone: 5, gold: 30_000 },
    2: { name: 'Power Cannon', howlite: 25, bloodstone: 12, gold: 45_000 },
    3: { name: 'Energy Cannon', howlite: 40, bloodstone: 50, gold: 98_000 },
  },
  moat: {
    1: { name: 'Small Moat', howlite: 5, bloodstone: 0, gold: 30_000 },
    2: { name: 'Big Moat', howlite: 30, bloodstone: 2, gold: 45_000 },
    3: { name: 'Silver Moat', howlite: 70, bloodstone: 35, gold: 98_000 },
  },
};

/** What one hunt does, as shares of all hunts. */
export interface Odds {
  catch: number;
  noAttraction: number;
  nightmancerMiss: number;
  nightfireMiss: number;
  /** Battering Rams attracted, caught or not. */
  ram: number;
  /** Every other mouse attracted and not caught. */
  miss: number;
  /** Howlite and Bloodstone a hunt, from the mice this setup catches. */
  howlite: number;
  bloodstone: number;
}

export function oddsFromEstimate(result: Estimate): Odds {
  const odds: Odds = {
    catch: 0,
    noAttraction: 0,
    nightmancerMiss: 0,
    nightfireMiss: 0,
    ram: 0,
    miss: 0,
    howlite: 0,
    bloodstone: 0,
  };
  let attracted = 0;
  for (const mouse of result.mice) {
    const attraction = mouse.attraction / 100;
    const caught = mouse.catches / 100;
    const missed = attraction - caught;
    const loot = LOOT_PER_MOUSE[mouse.type];
    attracted += attraction;
    odds.catch += caught;
    if (loot) {
      odds.howlite += caught * loot.howlite;
      odds.bloodstone += caught * loot.bloodstone;
    }
    if (mouse.type === BATTERING_RAM) odds.ram += attraction;
    else if (mouse.type === NIGHTMANCER) odds.nightmancerMiss += missed;
    else if (mouse.type === NIGHTFIRE) odds.nightfireMiss += missed;
    else odds.miss += missed;
  }
  odds.noAttraction = Math.max(0, 1 - attracted);
  return odds;
}

/** Odds for one setup in one phase, or undefined when there's no trap or no attraction data. */
export function oddsFor(catalog: Catalog, setup: Setup): Odds | undefined {
  const result = estimate(setup, catalog);
  return result ? oddsFromEstimate(result) : undefined;
}

/** A phase as the planner sees it: what one hunt does on average. */
export interface Step {
  catchRate: number;
  /** Wall health lost a hunt. */
  damage: number;
  /** Night progress a hunt, in hunts. */
  progress: number;
  howlite: number;
  bloodstone: number;
}

const hit = (damage: number, moat: number) => Math.max(0, damage - moat);

export function damagePerHunt(odds: Odds, moat: number, shielding: boolean): number {
  return (
    odds.noAttraction * hit(DAMAGE.noAttraction, moat) +
    odds.nightfireMiss * hit(DAMAGE.nightfireMiss, moat) +
    (odds.miss + odds.nightmancerMiss) * hit(shielding ? DAMAGE.shieldedMiss : DAMAGE.miss, moat) +
    odds.ram * hit(DAMAGE.ram, moat)
  );
}

/** Each hunt moves the night on one; a missed Nightmancer sends it back three from there. */
export function progressPerHunt(odds: Odds): number {
  return 1 - odds.nightmancerMiss * NIGHTMANCER_PUSHBACK;
}

export function toStep(odds: Odds, moat: number, shielding: boolean): Step {
  return {
    catchRate: odds.catch,
    damage: damagePerHunt(odds, moat, shielding),
    progress: progressPerHunt(odds),
    howlite: odds.howlite,
    bloodstone: odds.bloodstone,
  };
}

/** How much wall a step of progress costs: lower goes further. A phase that can't move forward costs everything. */
export function wallPerProgress(step: Step): number {
  if (step.progress <= 0) return Infinity;
  return step.damage / step.progress;
}

/** Negative when `a` is the better step. */
function compareSteps(a: Step, b: Step): number {
  const wall = wallPerProgress(a) - wallPerProgress(b);
  // Infinity - Infinity is NaN: two phases that can't move forward are even on the wall.
  if (wall !== 0 && !Number.isNaN(wall)) return wall;
  if (a.damage !== b.damage) return a.damage - b.damage;
  // Two traps that both hold the wall (often a Moat that soaks every hit) still differ in what they bring home and
  // how often they catch, so the one that pays for upgrades sooner wins.
  const loot = b.howlite + b.bloodstone - (a.howlite + a.bloodstone);
  if (loot !== 0) return loot;
  return b.catchRate - a.catchRate;
}

/** The better of two traps for a phase, or the only one there is. */
export function betterStep<T extends string>(
  options: { trap: T; step: Step | undefined }[],
): { trap: T; step: Step } | undefined {
  let best: { trap: T; step: Step } | undefined;
  for (const option of options) {
    if (!option.step) continue;
    const candidate = { trap: option.trap, step: option.step };
    if (!best || compareSteps(candidate.step, best.step) < 0) best = candidate;
  }
  return best;
}

export interface StageRun {
  stage: Stage;
  hunts: number;
  catches: number;
  /** Wall health lost here. */
  damage: number;
  howlite: number;
  bloodstone: number;
  /** The night got through this phase. */
  cleared: boolean;
}

export interface Night {
  /** Only the phases the night reached. */
  stages: StageRun[];
  hunts: number;
  howlite: number;
  bloodstone: number;
  /** Night progress when it ended, out of NIGHT_LENGTH. */
  progress: number;
  wallLeft: number;
  reachedDawn: boolean;
  /** The phase the night ended in, when it didn't reach Dawn. */
  endedIn?: Stage;
  /**
   * Why the night stops short of Dawn other than plain wear on the wall: a missed Nightmancer pushes it back faster
   * than it moves ('pushed-back'), or nothing moves at all and the wall never falls ('stuck', which never ends).
   */
  stall?: 'pushed-back' | 'stuck';
}

const EPSILON = 1e-9;

/** One night, from the start of Twilight with `health` on the wall. Everything is an average. */
export function runNight(steps: Record<Stage, Step>, health: number): Night {
  const night: Night = {
    stages: [],
    hunts: 0,
    howlite: 0,
    bloodstone: 0,
    progress: 0,
    wallLeft: Math.max(0, health),
    reachedDawn: false,
  };
  const spend = (stage: Stage, step: Step, hunts: number, cleared: boolean) => {
    const damage = Number.isFinite(hunts) ? Math.min(night.wallLeft, step.damage * hunts) : 0;
    const run: StageRun = {
      stage,
      hunts,
      catches: hunts * step.catchRate,
      damage,
      howlite: hunts * step.howlite,
      bloodstone: hunts * step.bloodstone,
      cleared,
    };
    night.stages.push(run);
    night.hunts += hunts;
    night.howlite += run.howlite;
    night.bloodstone += run.bloodstone;
    night.wallLeft = Math.max(0, night.wallLeft - damage);
  };

  if (night.wallLeft <= EPSILON) {
    night.endedIn = STAGES[0];
    return night;
  }
  for (const stage of STAGES) {
    const step = steps[stage];
    if (step.progress <= 0) {
      night.endedIn = stage;
      if (step.damage <= 0) {
        night.stall = 'stuck';
        spend(stage, step, Infinity, false);
        night.howlite = Infinity;
        night.bloodstone = Infinity;
        return night;
      }
      night.stall = 'pushed-back';
      spend(stage, step, night.wallLeft / step.damage, false);
      night.wallLeft = 0;
      return night;
    }
    const toClear = STAGE_LENGTH[stage] / step.progress;
    const toFall = step.damage > 0 ? night.wallLeft / step.damage : Infinity;
    if (toFall < toClear - EPSILON) {
      spend(stage, step, toFall, false);
      night.progress += toFall * step.progress;
      night.wallLeft = 0;
      night.endedIn = stage;
      return night;
    }
    spend(stage, step, toClear, true);
    night.progress += STAGE_LENGTH[stage];
    // A wall that falls on the last hunt of a phase is still down: a later phase that does no damage mustn't carry
    // the night on to more loot or Dawn.
    if (night.wallLeft <= EPSILON) {
      night.wallLeft = 0;
      night.endedIn = stage;
      return night;
    }
  }
  night.reachedDawn = true;
  return night;
}

export interface Upgrade extends Cost {
  part: Part;
  level: number;
  name: string;
}

/** The upgrades an ordered list of parts adds up to from `fort`, and which entries go past a part's top level. */
export function resolveUpgrades(fort: Fort, order: readonly Part[]): { upgrades: Upgrade[]; beyondMax: number[] } {
  const levels = { ...fort };
  const upgrades: Upgrade[] = [];
  const beyondMax: number[] = [];
  order.forEach((part, index) => {
    const level = levels[part] + 1;
    if (level > MAX_LEVEL[part]) {
      beyondMax.push(index);
      return;
    }
    levels[part] = level;
    upgrades.push({ part, level, ...UPGRADE_COST[part][level] });
  });
  return { upgrades, beyondMax };
}

export interface Inventory {
  howlite: number;
  bloodstone: number;
}

export interface NightRow {
  /** 1 for the first night. */
  index: number;
  fort: Fort;
  /** Meteorite Pieces to repair the wall to full before this night, in whole pieces. */
  repair: number;
  night: Night;
  /** Bought the morning after. */
  bought: Upgrade[];
}

export interface PlanStall {
  /** The upgrade the plan can't reach. */
  upgrade: Upgrade;
  /** What it's short of. */
  short: ('howlite' | 'bloodstone')[];
  /** The night that would have to pay for it. */
  night: Night;
}

export interface Plan {
  /** Every upgrade on the list is already built, or the inventory pays for all of it: no nights needed. */
  complete: boolean;
  upgrades: Upgrade[];
  /** Entries in the order that go past a part's top level. */
  beyondMax: number[];
  /** Bought from the inventory before the first night. */
  boughtNow: Upgrade[];
  nights: NightRow[];
  /** Set when the nights never pay for the next upgrade, or a night never ends. */
  stall?: PlanStall;
  /** What the upgrades cost in all. */
  cost: Cost;
  /** Howlite and Bloodstone still to farm after the inventory. */
  short: Inventory;
  /** Left over once the list is bought. */
  left: Inventory;
  fort: Fort;
}

export interface PlanInput {
  fort: Fort;
  /** Wall health now; undefined for full. */
  health?: number;
  inventory: Inventory;
  order: readonly Part[];
  /** Each phase's step with the fort at these levels, or undefined when a phase has no trap or data. */
  stepsFor: (fort: Fort) => Record<Stage, Step> | undefined;
  /** Gives up after this many nights. */
  maxNights?: number;
}

const sumCost = (upgrades: Upgrade[]): Cost =>
  upgrades.reduce(
    (sum, upgrade) => ({
      howlite: sum.howlite + upgrade.howlite,
      bloodstone: sum.bloodstone + upgrade.bloodstone,
      gold: sum.gold + upgrade.gold,
    }),
    { howlite: 0, bloodstone: 0, gold: 0 },
  );

/** Loot is an average, so a hair short of a cost is noise. */
const affords = (bag: Inventory, upgrade: Upgrade) =>
  bag.howlite >= upgrade.howlite - EPSILON && bag.bloodstone >= upgrade.bloodstone - EPSILON;

const DEFAULT_MAX_NIGHTS = 500;

export function plan(input: PlanInput): Plan {
  const { upgrades, beyondMax } = resolveUpgrades(input.fort, input.order);
  const cost = sumCost(upgrades);
  const have = { howlite: Math.max(0, input.inventory.howlite), bloodstone: Math.max(0, input.inventory.bloodstone) };
  const short = {
    howlite: Math.max(0, cost.howlite - have.howlite),
    bloodstone: Math.max(0, cost.bloodstone - have.bloodstone),
  };
  const finalFort = { ...input.fort };
  for (const upgrade of upgrades) finalFort[upgrade.part] = upgrade.level;
  const result: Plan = {
    complete: false,
    upgrades,
    beyondMax,
    boughtNow: [],
    nights: [],
    cost,
    short,
    left: { howlite: have.howlite - cost.howlite, bloodstone: have.bloodstone - cost.bloodstone },
    fort: finalFort,
  };

  // Nothing to farm: the list is empty, or the inventory already pays for it.
  if (short.howlite <= 0 && short.bloodstone <= 0) {
    return { ...result, complete: true, boughtNow: upgrades };
  }

  const fort = { ...input.fort };
  const bag = { ...have };
  let next = 0;
  const buy = (): Upgrade[] => {
    const bought: Upgrade[] = [];
    while (next < upgrades.length && affords(bag, upgrades[next])) {
      const upgrade = upgrades[next];
      bag.howlite -= upgrade.howlite;
      bag.bloodstone -= upgrade.bloodstone;
      fort[upgrade.part] = upgrade.level;
      bought.push(upgrade);
      next++;
    }
    return bought;
  };

  // Health belongs to the wall standing now. A wall bought before the first night starts with its extra health
  // missing, so the first night's repair counts it.
  const startFull = WALL_HEALTH[fort.wall];
  let health = Math.min(startFull, Math.max(0, input.health ?? startFull));
  result.boughtNow = buy();
  const maxNights = input.maxNights ?? DEFAULT_MAX_NIGHTS;

  while (next < upgrades.length) {
    const steps = input.stepsFor(fort);
    if (!steps) return { ...result, left: bag };
    const repair = Math.ceil(WALL_HEALTH[fort.wall] - health - EPSILON);
    const night = runNight(steps, WALL_HEALTH[fort.wall]);
    const upgrade = upgrades[next];
    const missing: PlanStall['short'] = [];
    if (bag.howlite < upgrade.howlite - EPSILON && !(night.howlite > EPSILON)) missing.push('howlite');
    if (bag.bloodstone < upgrade.bloodstone - EPSILON && !(night.bloodstone > EPSILON)) missing.push('bloodstone');
    if (night.stall === 'stuck' || missing.length > 0 || result.nights.length >= maxNights) {
      result.stall = { upgrade, short: missing, night };
      result.left = bag;
      return result;
    }
    bag.howlite += night.howlite;
    bag.bloodstone += night.bloodstone;
    const row: NightRow = {
      index: result.nights.length + 1,
      fort: { ...fort },
      repair: Math.max(0, repair),
      night,
      bought: [],
    };
    row.bought = buy();
    result.nights.push(row);
    health = night.wallLeft;
  }
  result.left = bag;
  return result;
}

/** Whole numbers as the tables show them. */
export const shown = (value: number) => Math.round(value + EPSILON);

export interface NightTotals {
  hunts: number;
  howlite: number;
  bloodstone: number;
  repair: number;
}

/**
 * Rounds the sums, not the rows. A plan runs to hundreds of nights, and adding up each night's rounded 0.4 Bloodstone
 * would show far less than the plan spent.
 */
export function nightTotals(rows: NightRow[]): NightTotals {
  const sum = rows.reduce(
    (total, row) => ({
      hunts: total.hunts + row.night.hunts,
      howlite: total.howlite + row.night.howlite,
      bloodstone: total.bloodstone + row.night.bloodstone,
      repair: total.repair + row.repair,
    }),
    { hunts: 0, howlite: 0, bloodstone: 0, repair: 0 },
  );
  return {
    hunts: shown(sum.hunts),
    howlite: shown(sum.howlite),
    bloodstone: shown(sum.bloodstone),
    repair: sum.repair,
  };
}

/** A run of nights that come out the same and buy nothing, or a single night. */
export interface NightGroup {
  /** The first night in the run; every night in it has the same figures. */
  row: NightRow;
  /** The last night's index. */
  last: number;
  count: number;
}

const sameNight = (a: NightRow, b: NightRow) =>
  a.night.reachedDawn === b.night.reachedDawn &&
  a.night.endedIn === b.night.endedIn &&
  a.repair === b.repair &&
  shown(a.night.hunts) === shown(b.night.hunts) &&
  shown(a.night.howlite) === shown(b.night.howlite) &&
  shown(a.night.bloodstone) === shown(b.night.bloodstone);

/** Folds runs of identical nights with no purchase into one, so a plan of hundreds of nights reads as a few rows. */
export function groupNights(rows: NightRow[]): NightGroup[] {
  const groups: NightGroup[] = [];
  for (const row of rows) {
    const previous = groups.at(-1);
    if (previous && previous.row.bought.length === 0 && row.bought.length === 0 && sameNight(previous.row, row)) {
      previous.last = row.index;
      previous.count++;
    } else {
      groups.push({ row, last: row.index, count: 1 });
    }
  }
  return groups;
}

/** Adds up the rounded rows, so a single night's total matches the phases on screen. */
export function stageTotals(stages: StageRun[]): {
  hunts: number;
  damage: number;
  howlite: number;
  bloodstone: number;
} {
  return stages.reduce(
    (sum, run) => ({
      hunts: sum.hunts + shown(run.hunts),
      damage: sum.damage + shown(run.damage),
      howlite: sum.howlite + shown(run.howlite),
      bloodstone: sum.bloodstone + shown(run.bloodstone),
    }),
    { hunts: 0, damage: 0, howlite: 0, bloodstone: 0 },
  );
}
