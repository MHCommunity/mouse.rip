// Bristle Woods Rift sand planner: how much Time Sand a run through the Acolyte Chamber takes.
//
// Ported from Toast's "Sand Calculator" for the Acolyte Chamber (v1.0.7, March 2021). A run has three
// steps, and every hunt in the chamber costs one Time Sand:
//
//   1. Charge the Obelisk. Rift loot from each catch charges it, and it needs 100. Each hunt also moves one sand to
//      the Absolute Acolyte.
//   2. Drain the Absolute Acolyte. Each catch takes back one of his sand. He can't be caught while he has any.
//   3. Catch the Absolute Acolyte. The sheet puts his attraction at 50% with a Rift Antiskele Charm and 40% without.
//
// A Portal Paladin that gets away steals one more Time Sand (sheet v1.0.3). Loot per catch is MHCT's for Runic String
// Cheese in the chamber, the same for every mouse, as the sheet's Loot tab has it, but refreshed each week. Catch rates come from the site's estimator,
// which replaces the sheet's CRE, Setup, Pop, MPE, Cheese, and Validation tabs.
//
// Where this departs from the sheet:
//   - Per hunt, the sheet adds Quantum Quartz's extra drops (one per drop, so the drop chance) without scaling them
//     by catches a hunt (Loot!D10). Here every per-catch figure is scaled the same way.
//   - The sheet counts the Rift Super Vacuum Charm's 0.87 loot a catch per catch (Loot!C13) but drops it per hunt
//     (Loot!C14). Both vacuum charms count here.
//   - The sheet's catch rate for the first two steps includes Absolute Acolyte catches, though he can't be caught
//     until his sand is gone. Here he's a miss in those steps.
//   - The sheet's limitations note has the Rift Antiskele Charm's attraction backwards (40% with it); its formula
//     and the note beside the charm both give 50% with it, which this follows.
//   - Hunts and sand are whole numbers, rounded up for each step, and the totals are the sum of those steps.
//   - It goes beyond a single run: it plans the runs to a goal of Absolute Acolyte catches (such as a box tier),
//     checks your sand against them, and says where the sand runs out. A goal you've already reached needs no
//     hunts, and a step the setup can't finish is named instead of being added up.

import type { Catalog } from '@/lib/catch-rate/data';
import { estimate, mouseCatch, trapStats, type Estimate, type Setup } from '@/lib/catch-rate/engine';
import { EMPTY_SETUP } from '@/lib/catch-rate/options';

import { CHEESE, LOCATION } from './data';

export const ACOLYTE = 'rift_acolyte';
export const PALADIN = 'rift_gate_guardian';
export const ANTISKELE = 'rift_anti_skele_trinket';
export const VACUUM_CHARMS = new Set(['rift_vacuum_trinket', 'super_rift_vacuum_trinket']);

/** Rift loot the Obelisk needs. */
export const OBELISK_CHARGE = 100;

/**
 * Each item of Rift loot that charges the Obelisk (LOOT_ITEMS), per catch while charging, and the share of catches that drop it, from MHCT (see chargingLoot).
 * The sheet's Loot tab had the same table from 71,874 catches.
 */
export type ChargingLoot = readonly { type: string; perCatch: number; dropChance: number }[];

/** Extra loot per catch from a Rift Vacuum or Rift Super Vacuum Charm. Quantum Quartz doubles it. */
export const VACUUM_LOOT = 0.87;

/** The Absolute Acolyte's attraction once his sand is gone. */
export const ACOLYTE_ATTRACTION = { antiskele: 0.5, other: 0.4 } as const;

/** The box each Absolute Acolyte catch drops, from that catch number on. */
export const BOXES = [
  { from: 1, type: 'rift_acolyte_chest_convertible', name: 'Mysterious Rift Box' },
  { from: 10, type: 'rift_acolyte_bronze_chest_convertible', name: 'Mysterious Bronze Rift Box' },
  { from: 100, type: 'rift_acolyte_silver_chest_convertible', name: 'Mysterious Silver Rift Box' },
  { from: 500, type: 'rift_acolyte_gold_chest_convertible', name: 'Mysterious Gold Rift Box' },
] as const;

export type Box = (typeof BOXES)[number];

/** The box the `catchNumber`th Absolute Acolyte catch drops. */
export function boxFor(catchNumber: number): Box {
  let box: Box = BOXES[0];
  for (const tier of BOXES) if (catchNumber >= tier.from) box = tier;
  return box;
}

/** Hunts and sand are averages, so a hair over a whole number is noise. */
export function whole(value: number): number {
  return value > 0 ? Math.ceil(value - 1e-9) : 0;
}

/** What one hunt in a step does, as shares of all hunts. */
export interface Odds {
  /** Catches, not counting the Absolute Acolyte. */
  catches: number;
  /** Portal Paladins that get away, each stealing one Time Sand. */
  paladinMisses: number;
}

/** Odds for one hunt from the estimator's result. */
export function oddsFromEstimate(result: Estimate): Odds {
  let catches = 0;
  let paladinMisses = 0;
  for (const mouse of result.mice) {
    if (mouse.type !== ACOLYTE) catches += mouse.catches / 100;
    if (mouse.type === PALADIN) paladinMisses += (mouse.attraction - mouse.catches) / 100;
  }
  return { catches, paladinMisses };
}

/** Odds for a setup while the Absolute Acolyte still has sand, or undefined without a trap or attraction data. */
export function oddsFor(catalog: Catalog, setup: Setup): Odds | undefined {
  const result = estimate({ ...setup, extras: { ...setup.extras, acolyteSand: true } }, catalog);
  return result ? oddsFromEstimate(result) : undefined;
}

/** The setup's catch rate against the Absolute Acolyte once his sand is gone. */
export function acolyteCatchRate(catalog: Catalog, setup: Setup): number | undefined {
  const drained = { ...setup, extras: { ...setup.extras, acolyteSand: false } };
  const trap = trapStats(drained, catalog);
  return trap ? mouseCatch(drained, catalog, trap, ACOLYTE).catchRate : undefined;
}

/** Share of hunts that attract the Absolute Acolyte once his sand is gone. */
export function acolyteAttraction(charm: string): number {
  return charm === ANTISKELE ? ACOLYTE_ATTRACTION.antiskele : ACOLYTE_ATTRACTION.other;
}

/** Rift loot per catch while charging. */
export function lootPerCatch(table: ChargingLoot, quartz: boolean, vacuum: boolean): number {
  let loot = 0;
  for (const item of table) loot += item.perCatch + (quartz ? item.dropChance : 0);
  if (vacuum) loot += VACUUM_LOOT * (quartz ? 2 : 1);
  return loot;
}

/** Rift loot per hunt while charging. */
export function lootPerHunt(table: ChargingLoot, catches: number, quartz: boolean, vacuum: boolean): number {
  return catches * lootPerCatch(table, quartz, vacuum);
}

/** Hunts to charge the Obelisk from `charge` (0–100) with `perHunt` loot a hunt. */
export function chargeHunts(charge: number, perHunt: number): number {
  const left = Math.max(0, OBELISK_CHARGE - charge);
  if (left <= 0) return 0;
  return perHunt > 0 ? left / perHunt : Infinity;
}

/** Hunts to take back `sand` of the Absolute Acolyte's sand at `catches` a hunt. */
export function drainHunts(sand: number, catches: number): number {
  if (sand <= 0) return 0;
  return catches > 0 ? sand / catches : Infinity;
}

/** Average hunts to catch the Absolute Acolyte once his sand is gone. */
export function catchHunts(attraction: number, catchRate: number): number {
  const chance = attraction * catchRate;
  return chance > 0 ? 1 / chance : Infinity;
}

/**
 * Sand the Absolute Acolyte has once the Obelisk is full: one for every charging hunt, as the sheet has it
 * (Results!C11). Silvermane's 2017 guide counted one fewer on a run (the hunt that fills the Obelisk giving none), but
 * neither the game's text nor MHWiki settles that hunt, and a sand too many is the safer way to be wrong.
 */
export function acolyteSandAfterCharge(sandNow: number, wholeChargeHunts: number): number {
  return Math.max(0, sandNow) + Math.max(0, wholeChargeHunts);
}

export type StepKey = 'charge' | 'drain' | 'catch';
export const STEPS: readonly StepKey[] = ['charge', 'drain', 'catch'];

/** One step as the planner sees it. */
export interface StepOdds extends Odds {
  /** Charging only: Rift loot per catch. */
  lootPerCatch?: number;
  /** Catching only: chance a hunt catches the Absolute Acolyte. */
  acolyteChance?: number;
}

/** What changes catch rates: the only inputs that need the estimator. */
export interface Gear {
  weapon: string;
  base: string;
  /** The charm for each step, or '' for none. */
  charms: Record<StepKey, string>;
  goldenShield: boolean;
  riftstalker: boolean;
  bonuses?: string[];
  dragonsMight?: boolean;
  bonusPower: number;
  bonusLuck: number;
  umbraFloor: number;
  /** The Acolyte Chamber population, by what's been cleared on the way. */
  chamber: string;
}

/** Each step's odds with this gear, or undefined until there's a trap and attraction data for every step. */
export function gearOdds(catalog: Catalog, gear: Gear): Record<StepKey, StepOdds> | undefined {
  const setupFor = (step: StepKey): Setup => ({
    ...EMPTY_SETUP,
    location: LOCATION,
    stage: gear.chamber,
    cheese: CHEESE,
    weapon: gear.weapon,
    base: gear.base,
    charm: gear.charms[step],
    goldenShield: gear.goldenShield,
    riftstalker: gear.riftstalker,
    bonuses: gear.bonuses,
    bonusPower: gear.bonusPower,
    bonusLuck: gear.bonusLuck,
    extras: { umbraFloor: gear.umbraFloor, dragonsMight: gear.dragonsMight },
  });
  const charge = oddsFor(catalog, setupFor('charge'));
  const drain = oddsFor(catalog, setupFor('drain'));
  const catching = oddsFor(catalog, setupFor('catch'));
  const acolyte = acolyteCatchRate(catalog, setupFor('catch'));
  if (!charge || !drain || !catching || acolyte === undefined) return undefined;
  return {
    charge,
    drain,
    catch: { ...catching, acolyteChance: acolyteAttraction(gear.charms.catch) * acolyte },
  };
}

/** Adds the charging loot, which turns on Quantum Quartz and the charging charm but not the catch rates. */
export function withLoot(
  odds: Record<StepKey, StepOdds>,
  table: ChargingLoot,
  quartz: boolean,
  chargeCharm: string,
): Record<StepKey, StepOdds> {
  const perCatch = lootPerCatch(table, quartz, VACUUM_CHARMS.has(chargeCharm));
  return { ...odds, charge: { ...odds.charge, lootPerCatch: perCatch } };
}

export interface Progress {
  /** Obelisk charge, 0–100. */
  obelisk: number;
  /** The Absolute Acolyte's sand. */
  acolyteSand: number;
}

export const START: Progress = { obelisk: 0, acolyteSand: 0 };

export interface PlanInput {
  steps: Record<StepKey, StepOdds>;
  progress: Progress;
  /** Time Sand in the hunter's inventory. */
  sand: number;
  /** Absolute Acolyte catches so far. */
  catches: number;
  /** Absolute Acolyte catches wanted in total. */
  goal: number;
}

export interface Row {
  step: StepKey;
  /** Whole hunts. */
  hunts: number;
  /** Whole Time Sand: one a hunt, plus what Portal Paladins steal. */
  sand: number;
}

export interface Run {
  rows: Row[];
  hunts: number;
  sand: number;
  /** The Absolute Acolyte's sand once the Obelisk is full. */
  acolyteSand: number;
}

/** Where the hunter's sand runs out. */
export type Shortfall =
  | { step: 'charge'; obelisk: number }
  | { step: 'drain'; acolyteSand: number }
  | { step: 'catch'; huntsLeft: number; catchChance: number };

export type Plan =
  | { status: 'done'; catches: number; goal: number }
  | { status: 'stalled'; step: StepKey }
  | {
      status: 'ok';
      catches: number;
      goal: number;
      /** What's left of the run in progress. */
      thisRun: Run;
      /** A run from an empty Obelisk, when the goal needs more than this one. */
      fullRun?: Run;
      /** Full runs after this one. */
      moreRuns: number;
      totalHunts: number;
      totalSand: number;
      /** Time Sand still to find, in whole sand. */
      short: number;
      /** Catches the hunter's sand reaches. Never more than the goal, and never one the sand doesn't cover. */
      reached: number;
      /** Where the sand runs out in the run it can't finish, if it can't reach the goal. */
      shortfall?: Shortfall;
      /**
       * Only the catch left and sand to cover it: the hunts the sand pays for and the chance they catch him. Sand that
       * covers the average can still run out, since he escapes some of the time.
       */
      atCatch?: { hunts: number; catchChance: number };
    };

/** The rest of a run from `progress`, or the step that never finishes. */
export function runFrom(steps: Record<StepKey, StepOdds>, progress: Progress): Run | { stalled: StepKey } {
  const charge = steps.charge;
  const perHunt = charge.catches * (charge.lootPerCatch ?? 0);
  const chargeF = chargeHunts(progress.obelisk, perHunt);
  if (!Number.isFinite(chargeF)) return { stalled: 'charge' };
  const chargeRow = row('charge', chargeF, charge.paladinMisses);

  const acolyteSand =
    progress.obelisk >= OBELISK_CHARGE
      ? Math.max(0, progress.acolyteSand)
      : acolyteSandAfterCharge(progress.acolyteSand, chargeRow.hunts);
  const drainF = drainHunts(acolyteSand, steps.drain.catches);
  if (!Number.isFinite(drainF)) return { stalled: 'drain' };

  const catchF = (steps.catch.acolyteChance ?? 0) > 0 ? 1 / (steps.catch.acolyteChance ?? 0) : Infinity;
  if (!Number.isFinite(catchF)) return { stalled: 'catch' };

  const rows = [
    chargeRow,
    row('drain', drainF, steps.drain.paladinMisses),
    row('catch', catchF, steps.catch.paladinMisses),
  ];
  return {
    rows,
    hunts: rows.reduce((sum, r) => sum + r.hunts, 0),
    sand: rows.reduce((sum, r) => sum + r.sand, 0),
    acolyteSand,
  };
}

function row(step: StepKey, hunts: number, paladinMisses: number): Row {
  return { step, hunts: whole(hunts), sand: whole(hunts * (1 + Math.max(0, paladinMisses))) };
}

/**
 * About how many catching hunts `sand` pays for, Portal Paladins' thefts included, and the chance one of them catches
 * him. The chance comes from hunt by hunt outcomes, not the average cost: 1 Time Sand always buys a hunt, even when a
 * Portal Paladin could steal a second one.
 */
export function catchWith(odds: StepOdds, sand: number): { hunts: number; catchChance: number } {
  const left = Math.floor(Math.max(0, sand));
  // Rounded the way the breakdown rounds the same hunts into sand, so 4 sand reads as 4 hunts in both places.
  const average = Math.round(left / (1 + Math.max(0, odds.paladinMisses)));
  return { hunts: left > 0 ? Math.max(1, average) : 0, catchChance: catchChanceWith(odds, left) };
}

/**
 * The chance `sand` catches him, where each hunt catches him (ending it), or a Portal Paladin gets away and the hunt
 * costs 2 sand, or it costs 1. A run over sand left, so it costs one step per sand.
 */
function catchChanceWith(odds: StepOdds, sand: number): number {
  const catchOdds = Math.min(1, Math.max(0, odds.acolyteChance ?? 0));
  const theft = Math.min(1 - catchOdds, Math.max(0, odds.paladinMisses));
  const plain = 1 - catchOdds - theft;
  // Chance with one and two fewer sand; a theft on the last sand just leaves none, the same as no sand.
  let prev = 0;
  let prev2 = 0;
  for (let s = 1; s <= sand; s++) {
    const next = catchOdds + theft * prev2 + plain * prev;
    prev2 = prev;
    prev = next;
    // More sand only nudges a chance this close to certain, so thousands of sand needn't all be walked.
    if (1 - next < 1e-12) return next;
  }
  return prev;
}

/** Where `sand` runs out in `run`, which it doesn't cover. */
export function shortfallIn(run: Run, sand: number, steps: Record<StepKey, StepOdds>, progress: Progress): Shortfall {
  let left = Math.max(0, sand);
  for (const r of run.rows) {
    if (left >= r.sand) {
      left -= r.sand;
      continue;
    }
    const odds = steps[r.step];
    const hunts = left / (1 + Math.max(0, odds.paladinMisses));
    if (r.step === 'charge') {
      const charged = progress.obelisk + hunts * odds.catches * (odds.lootPerCatch ?? 0);
      // The step isn't finished, so the Obelisk isn't full, whatever the averages say.
      return { step: 'charge', obelisk: Math.min(OBELISK_CHARGE - 1, Math.floor(charged)) };
    }
    if (r.step === 'drain') {
      return { step: 'drain', acolyteSand: Math.max(1, whole(run.acolyteSand - hunts * odds.catches)) };
    }
    const { hunts: huntsLeft, catchChance } = catchWith(odds, left);
    return { step: 'catch', huntsLeft, catchChance };
  }
  // Only reached if the sand covers the run after all.
  return { step: 'catch', huntsLeft: Math.floor(left), catchChance: 1 };
}

export function plan(input: PlanInput): Plan {
  const catches = Math.max(0, Math.floor(input.catches));
  const goal = Math.max(0, Math.floor(input.goal));
  // Nothing to simulate when the goal is already met.
  if (catches >= goal) return { status: 'done', catches, goal };

  const thisRun = runFrom(input.steps, input.progress);
  if ('stalled' in thisRun) return { status: 'stalled', step: thisRun.stalled };
  const moreRuns = goal - catches - 1;
  // Later runs start from an empty Obelisk; only a goal past this run needs one to finish.
  const later = moreRuns > 0 ? runFrom(input.steps, START) : undefined;
  if (later && 'stalled' in later) return { status: 'stalled', step: later.stalled };
  const fullRun = later ?? thisRun;

  const totalHunts = thisRun.hunts + moreRuns * fullRun.hunts;
  const totalSand = thisRun.sand + moreRuns * fullRun.sand;
  const sand = Math.max(0, Math.floor(input.sand));
  const base = { status: 'ok' as const, catches, goal, thisRun, fullRun: later, moreRuns, totalHunts, totalSand };

  if (sand >= totalSand) {
    const onlyCatch = moreRuns === 0 && thisRun.rows.every((r) => r.step === 'catch' || r.hunts === 0);
    return { ...base, short: 0, reached: goal, atCatch: onlyCatch ? catchWith(input.steps.catch, sand) : undefined };
  }
  const short = totalSand - sand;
  if (sand < thisRun.sand) {
    return { ...base, short, reached: catches, shortfall: shortfallIn(thisRun, sand, input.steps, input.progress) };
  }
  const afterThis = sand - thisRun.sand;
  const fullRuns = Math.floor(afterThis / fullRun.sand);
  return {
    ...base,
    short,
    reached: catches + 1 + fullRuns,
    shortfall: shortfallIn(fullRun, afterThis - fullRuns * fullRun.sand, input.steps, START),
  };
}
