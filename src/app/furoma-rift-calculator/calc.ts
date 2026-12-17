// Furoma Rift Pagoda cycle planner: charge the battery, hunt it down level by level with a cheese for each, retreat,
// and count the Enerchi and Battery Fragments the cycle costs and earns.
//
// Ported from two community spreadsheets:
//
// - Toast's "Furoma Rift Battery Calculator" (v1.25, 2021): the battery table (capacity, Enerchi
//   drained per hunt, the power and luck each level adds, repair costs), its Enerchi-per-hunt formula, the half of
//   the battery lost on retreat, the Attuned Enerchi Induction Base's extra fragment, the cheese to use at each level,
//   and averaging the Training Grounds' Enerchi for each cheese from MHCT.
// - Ulver's "F-Rift Cycle Calculator" (v3.01, 2020): the cycle as a whole, from charging the battery to farming the
//   Enerchi it's short, the Enerchi each Pagoda mouse drops, the Enerchi Charm and Induction Base bonuses, smashing
//   Rift Blossom Branches for 100 Enerchi each, and the Shielding Charm stopping pillages.
//
// Each battery level holds a fixed amount of Enerchi. A hunt drains some: a set amount for a catch, more for a miss,
// and the most when a mouse pillages after a failed catch. When a level empties the battery drops to the one below.
// Retreating hands back half of what's left in the battery. Everything is an average: hunts, catches, and loot are
// expected values from the catch rate estimator and MHCT drop rates.
//
// Where the sheets disagree with each other or with their own notes, this follows the intent:
//
// - Toast's "Total Enerchi Used" subtracts the exit level's capacity where it means the Enerchi left below it, so it
//   comes out 20 short when you run the battery dry. Here a cycle costs the full charge, less the half you get back.
// - Toast's Loot tab looks up Enerchi per catch, the Induction Base's proc rate, and Rift Blossom Branches by
//   matching against the fragment rows, so each lands on another battery's row (battery 10 reads battery 8's
//   Enerchi). Here every mouse's own drops are used instead.
// - Toast counts every Rift Blossom Branch as 100 Enerchi gained. Ulver only smashes as many as the cycle is short,
//   which this follows, and smashing is optional.
// - Toast leaves out the Enerchi Charm's bonus. Ulver counts it, and this does too.
// - Ulver's loot and Enerchi formulas use an older catch formula and cap each mouse's catch rate at 100 rather than
//   100%, so a strong trap could catch a mouse more than once a hunt. The site's catch rate engine replaces both
//   sheets' own catch rates.
// - The two sheets split failed catches differently: Toast has a quarter of them pillage, Ulver half. This uses
//   Toast's quarter, and Ulver's rule that a Shielding Charm stops pillages.
// - Ulver counts 75 Enerchi for each Unstable Broom, but MHCT has a broom holding anywhere from 25 to 300. Brooms are
//   listed as loot and left out of the Enerchi.
// - Ulver sizes a cycle by the pieces of cheese you bring; Toast by the battery levels you hunt. This plans by level
//   and works out the cheese, rounded up to whole pieces for each level.
// - For the Training Grounds, Ulver guesses each mouse's Enerchi. Toast has MHCT averages for each cheese; this works
//   the same averages out from MHCT's current data each week, leaving out the Enerchi Charms, whose bonus is added
//   on top.

import type { Estimate } from '@/lib/catch-rate/engine';

export const MAX_BATTERY = 10;

export interface BatteryLevel {
  level: number;
  /** Enerchi this level holds. */
  capacity: number;
  /** Enerchi from this level down to empty: what charging the battery to this level costs. */
  cumulative: number;
  /** Enerchi a hunt drains: a catch, a failure to attract or catch, and a pillage after a failed catch. */
  drain: { catch: number; miss: number; pillage: number };
  /** What repairing this level costs. */
  repair: { fragments: number; tinyPlatinumBars: number; riftCircuitry: number };
}

const level = (
  n: number,
  capacity: number,
  cumulative: number,
  drain: [number, number, number],
  repair: [number, number, number],
): BatteryLevel => ({
  level: n,
  capacity,
  cumulative,
  drain: { catch: drain[0], miss: drain[1], pillage: drain[2] },
  repair: { fragments: repair[0], tinyPlatinumBars: repair[1], riftCircuitry: repair[2] },
});

/** Toast's "Frift Effects" tab, which Ulver's battery table matches. Battery 1 comes with the droid. */
export const BATTERY: readonly BatteryLevel[] = [
  level(1, 20, 20, [1, 2, 4], [0, 0, 0]),
  level(2, 45, 65, [1, 2, 4], [2, 1, 0]),
  level(3, 75, 140, [1, 3, 4], [8, 1, 0]),
  level(4, 120, 260, [2, 3, 4], [18, 1, 0]),
  level(5, 200, 460, [2, 3, 4], [30, 4, 0]),
  level(6, 310, 770, [5, 7, 8], [90, 4, 1]),
  level(7, 450, 1220, [6, 8, 9], [200, 4, 2]),
  level(8, 615, 1835, [10, 15, 20], [400, 6, 3]),
  level(9, 790, 2625, [20, 22, 25], [700, 6, 4]),
  level(10, 975, 3600, [30, 35, 50], [1000, 10, 5]),
];

export function battery(n: number): BatteryLevel {
  return BATTERY[Math.min(MAX_BATTERY, Math.max(1, Math.round(n))) - 1];
}

/** Enerchi in the battery from `n` down: 0 below battery 1. */
export function cumulativeEnerchi(n: number): number {
  return n < 1 ? 0 : battery(n).cumulative;
}

/** Share of failed catches where the mouse pillages. Toast's sheet; Ulver's has half. */
export const PILLAGE_SHARE = 0.25;

/** Enerchi a smashed Rift Blossom Branch gives. */
export const ENERCHI_PER_BRANCH = 100;

/** Enerchi each Pagoda mouse drops when caught: Ulver's "Chi, in" column, which MHCT's per-cheese averages bear out. */
export const PAGODA_ENERCHI: Record<string, number> = {
  rift_belt_student: 1,
  rift_claw_student: 1,
  rift_fang_student: 1,
  rift_ninja: 1,
  rift_kung_fu: 1,
  rift_monk: 1,
  rift_samurai: 1,
  rift_belt_master: 2,
  rift_claw_master: 2,
  rift_fang_master: 2,
  rift_dojo_master: 3,
  rift_dojo_sensei: 4,
};

/**
 * Enerchi per catch in the Training Grounds with each cheese, and the share of catches that drop some, without the
 * Enerchi Charms (see trainingGroundsEnerchi). A cheese without data isn't listed.
 */
export type TrainingGroundsEnerchi = Record<string, { perCatch: number; dropChance: number; catches?: number }>;

export const INDUCTION_BASE = 'furoma_rift_energy_base';
export const ATTUNED_INDUCTION_BASE = 'furoma_rift_energy_upgraded_base';
export const ENERCHI_CHARM = 'rift_furoma_energy_trinket';
export const SUPER_ENERCHI_CHARM = 'rift_super_furoma_energy_trinket';
export const SHIELDING_CHARM = 'shielding_trinket';

/** Extra Enerchi on each catch that drops some, from the base and charm. The Enerchi Charms make every catch drop. */
export function enerchiBonus(base: string, charm: string): { perDrop: number; everyCatch: boolean } {
  const fromBase = base === ATTUNED_INDUCTION_BASE ? 3 : base === INDUCTION_BASE ? 2 : 0;
  const fromCharm = charm === SUPER_ENERCHI_CHARM ? 5 : charm === ENERCHI_CHARM ? 2 : 0;
  return { perDrop: fromBase + fromCharm, everyCatch: fromCharm > 0 };
}

/** One hunt at a battery level with one cheese, as shares of all hunts. */
export interface Odds {
  /** Catches a hunt. */
  catch: number;
  /** Mice attracted a hunt: the pieces of cheese a hunt uses. */
  attracted: number;
  /** Each mouse's catches a hunt. */
  catches: { type: string; perHunt: number }[];
}

export function oddsFromEstimate(result: Estimate): Odds {
  return {
    catch: result.overall.catches / 100,
    attracted: result.overall.attraction / 100,
    catches: result.mice.map((mouse) => ({ type: mouse.type, perHunt: mouse.catches / 100 })),
  };
}

/** Enerchi one hunt drains at battery `n`. */
export function drainPerHunt(
  odds: Pick<Odds, 'catch' | 'attracted'>,
  n: number,
  { shielding = false, pillageShare = PILLAGE_SHARE }: { shielding?: boolean; pillageShare?: number } = {},
): number {
  const { drain } = battery(n);
  const failToAttract = Math.max(0, 1 - odds.attracted);
  const failToCatch = Math.max(0, odds.attracted - odds.catch);
  const pillage = shielding ? 0 : pillageShare;
  return (
    odds.catch * drain.catch +
    failToAttract * drain.miss +
    failToCatch * ((1 - pillage) * drain.miss + pillage * drain.pillage)
  );
}

/** The items Pagoda mice drop that the plan counts, by MHCT item id. */
export const LOOT_ITEMS = [
  { id: 2082, type: 'rift_battery_piece_crafting_item', name: 'Battery Fragment' },
  { id: 1547, type: 'rift_circuitry_stat_item', name: 'Rift Circuitry' },
  { id: 2084, type: 'rift_blossom_branch_crafting_item', name: 'Rift Blossom Branch' },
  { id: 2085, type: 'rift_cheese_belt_token_crafting_item', name: 'Chi Belt Token' },
  { id: 2086, type: 'rift_cheese_claw_token_crafting_item', name: 'Chi Claw Token' },
  { id: 2087, type: 'rift_cheese_fang_token_crafting_item', name: 'Chi Fang Token' },
  { id: 2083, type: 'rift_belt_shard_craft_item', name: 'Chi Belt Heirloom' },
  { id: 2089, type: 'rift_claw_shard_craft_item', name: 'Chi Claw Heirloom' },
  { id: 2090, type: 'rift_fang_shard_craft_item', name: 'Chi Fang Heirloom' },
  { id: 2091, type: 'rift_onyx_stone_craft_item', name: 'Null Onyx Stone' },
  { id: 2116, type: 'unstable_broom_convertible', name: 'Unstable Broom' },
] as const;

export type LootItem = (typeof LOOT_ITEMS)[number]['type'];
export const FRAGMENT: LootItem = 'rift_battery_piece_crafting_item';
export const BRANCH: LootItem = 'rift_blossom_branch_crafting_item';

/** What each Pagoda mouse drops a catch, by item, and how often it drops Battery Fragments at all. */
export type PagodaLoot = Record<string, { perCatch: Partial<Record<LootItem, number>>; fragmentChance: number }>;

export interface HuntYield {
  fragments: number;
  enerchi: number;
  loot: Partial<Record<LootItem, number>>;
}

/** Fragments, Enerchi, and loot one hunt brings in. */
export function yieldPerHunt(odds: Odds, loot: PagodaLoot, base: string, charm: string): HuntYield {
  const bonus = enerchiBonus(base, charm);
  const attuned = base === ATTUNED_INDUCTION_BASE;
  let enerchi = 0;
  const items: Partial<Record<LootItem, number>> = {};
  for (const { type, perHunt } of odds.catches) {
    const own = PAGODA_ENERCHI[type] ?? 0;
    enerchi += perHunt * (own + (own > 0 || bonus.everyCatch ? bonus.perDrop : 0));
    const drops = loot[type];
    if (!drops) continue;
    for (const [item, amount] of Object.entries(drops.perCatch) as [LootItem, number][]) {
      items[item] = (items[item] ?? 0) + perHunt * amount;
    }
    // The Attuned Enerchi Induction Base adds a fragment whenever a mouse drops some.
    if (attuned) items[FRAGMENT] = (items[FRAGMENT] ?? 0) + perHunt * drops.fragmentChance;
  }
  return { fragments: items[FRAGMENT] ?? 0, enerchi, loot: items };
}

export interface LevelResult {
  level: number;
  cheese: string;
  catchRate: number;
  drain: number;
  hunts: number;
  /** Pieces of cheese, as an average. */
  pieces: number;
  fragments: number;
  enerchi: number;
  loot: Partial<Record<LootItem, number>>;
}

/** Hunting one battery level from full to empty. */
export function huntLevel(n: number, cheese: string, odds: Odds, perHunt: HuntYield, shielding: boolean): LevelResult {
  const drain = drainPerHunt(odds, n, { shielding });
  const hunts = battery(n).capacity / drain;
  const loot: Partial<Record<LootItem, number>> = {};
  for (const [item, amount] of Object.entries(perHunt.loot) as [LootItem, number][]) loot[item] = amount * hunts;
  return {
    level: n,
    cheese,
    catchRate: odds.catch,
    drain,
    hunts,
    pieces: hunts * odds.attracted,
    fragments: perHunt.fragments * hunts,
    enerchi: perHunt.enerchi * hunts,
    loot,
  };
}

/** The levels a cycle hunts, top first. */
export function levelsHunted(entry: number, exit: number): number[] {
  const top = Math.min(MAX_BATTERY, Math.max(1, Math.round(entry)));
  const bottom = Math.min(top, Math.max(1, Math.round(exit)));
  return Array.from({ length: top - bottom + 1 }, (_, i) => top - i);
}

export interface LevelInput {
  cheese: string;
  /** Undefined when there's no attraction data for this cheese, or no trap yet. */
  odds: Odds | undefined;
}

export interface CycleInput {
  entry: number;
  exit: number;
  /** By battery level; only the levels hunted are read. */
  levels: Record<number, LevelInput>;
  base: string;
  charm: string;
  loot: PagodaLoot;
}

export interface Cycle {
  rows: LevelResult[];
  /** Levels hunted that have no catch rates, so the cycle can't be worked out. */
  missing: number[];
}

export function huntCycle(input: CycleInput): Cycle {
  const shielding = input.charm === SHIELDING_CHARM;
  const rows: LevelResult[] = [];
  const missing: number[] = [];
  for (const n of levelsHunted(input.entry, input.exit)) {
    const plan = input.levels[n];
    if (!plan?.odds) {
      missing.push(n);
      continue;
    }
    rows.push(
      huntLevel(n, plan.cheese, plan.odds, yieldPerHunt(plan.odds, input.loot, input.base, input.charm), shielding),
    );
  }
  return missing.length > 0 ? { rows: [], missing } : { rows, missing };
}

/** One level's row as the page shows it, in whole numbers. */
export interface WholeRow {
  level: number;
  cheese: string;
  catchRate: number;
  hunts: number;
  pieces: number;
  fragments: number;
  enerchi: number;
}

export interface WholeCycle {
  rows: WholeRow[];
  /** Sums of the rows, so the totals line matches what's shown. */
  totals: { hunts: number; pieces: number; fragments: number; enerchi: number };
  /**
   * The same sums before rounding, for forecasts over many cycles: a third of a fragment a level rounds to none on
   * every row, yet a few cycles still repair a level.
   */
  exact: { hunts: number; pieces: number; fragments: number; enerchi: number };
  /** Cheese to bring, by type: each level's pieces rounded up, then added. */
  cheese: { cheese: string; pieces: number }[];
  /** Everything else the cycle drops, rounded down to what you can count on. */
  loot: { type: LootItem; amount: number }[];
}

/** Hunts, fragments, and Enerchi rounded to whole numbers; cheese rounded up, since a piece can't be split. */
export function wholeCycle(cycle: Cycle): WholeCycle {
  const rows = cycle.rows.map((row) => ({
    level: row.level,
    cheese: row.cheese,
    catchRate: row.catchRate,
    hunts: Math.round(row.hunts),
    pieces: Math.ceil(row.pieces - 1e-9),
    fragments: Math.round(row.fragments),
    enerchi: Math.round(row.enerchi),
  }));
  type Key = 'hunts' | 'pieces' | 'fragments' | 'enerchi';
  const sum = (key: Key) => rows.reduce((total, row) => total + row[key], 0);
  const exact = (key: Key) => cycle.rows.reduce((total, row) => total + row[key], 0);

  const cheese = new Map<string, number>();
  for (const row of rows) cheese.set(row.cheese, (cheese.get(row.cheese) ?? 0) + row.pieces);

  const loot: { type: LootItem; amount: number }[] = [];
  for (const { type } of LOOT_ITEMS) {
    const amount =
      type === FRAGMENT
        ? sum('fragments')
        : Math.floor(cycle.rows.reduce((total, row) => total + (row.loot[type] ?? 0), 0));
    if (amount > 0) loot.push({ type, amount });
  }

  return {
    rows,
    totals: { hunts: sum('hunts'), pieces: sum('pieces'), fragments: sum('fragments'), enerchi: sum('enerchi') },
    exact: {
      hunts: exact('hunts'),
      pieces: exact('pieces'),
      fragments: exact('fragments'),
      enerchi: exact('enerchi'),
    },
    cheese: [...cheese].map(([type, pieces]) => ({ cheese: type, pieces })),
    loot,
  };
}

/** Enerchi handed back on retreating after `exit`: half of what's left, rounded down. Nothing if the battery ran dry. */
export function retreatRefund(exit: number, leftInExitLevel = 0): number {
  return Math.floor((leftInExitLevel + cumulativeEnerchi(exit - 1)) / 2);
}

export interface Balance {
  /** Charging the battery to the entry level. */
  charge: number;
  refund: number;
  fromMice: number;
  branchesSmashed: number;
  fromBranches: number;
  /** refund + fromMice + fromBranches - charge: what a cycle leaves you up or down. */
  net: number;
}

/**
 * The Enerchi one cycle costs and brings back. With `smash`, Rift Blossom Branches from the cycle are smashed, only as
 * many as it takes to cover the shortfall and only whole ones.
 */
export function enerchiBalance(
  entry: number,
  exit: number,
  fromMice: number,
  branches: number,
  smash: boolean,
): Balance {
  const charge = cumulativeEnerchi(entry);
  const refund = retreatRefund(exit);
  const short = charge - refund - fromMice;
  const branchesSmashed =
    smash && short > 0 ? Math.min(Math.floor(branches), Math.ceil(short / ENERCHI_PER_BRANCH)) : 0;
  const fromBranches = branchesSmashed * ENERCHI_PER_BRANCH;
  return { charge, refund, fromMice, branchesSmashed, fromBranches, net: refund + fromMice + fromBranches - charge };
}

/**
 * The balance for `cycle` from its unrounded Enerchi and branches. Rows rounded one by one can add up to the charge when
 * the cycle really falls short of it, which would hide a shortfall or smash one branch too few.
 */
export function cycleBalance(cycle: Cycle, entry: number, exit: number, smash: boolean): Balance {
  const enerchi = cycle.rows.reduce((sum, row) => sum + row.enerchi, 0);
  const branches = cycle.rows.reduce((sum, row) => sum + (row.loot[BRANCH] ?? 0), 0);
  return enerchiBalance(entry, exit, enerchi, branches, smash);
}

/** Enerchi a hunt in the Training Grounds brings in, or undefined for an unrecorded cheese. */
export function trainingGroundsEnerchiPerHunt(
  enerchi: TrainingGroundsEnerchi,
  catchRate: number,
  cheese: string,
  base: string,
  charm: string,
): number | undefined {
  const drops = enerchi[cheese];
  if (!drops) return undefined;
  const bonus = enerchiBonus(base, charm);
  return catchRate * (drops.perCatch + bonus.perDrop * (bonus.everyCatch ? 1 : drops.dropChance));
}

export type Farming = { hunts: number; stalled: false } | { hunts: undefined; stalled: true; missing?: true };

/** Whole Training Grounds hunts to collect `needed` Enerchi. None if nothing's needed; stalled if a hunt brings none. */
export function farmEnerchi(needed: number, perHunt: number | undefined): Farming {
  if (needed <= 0) return { hunts: 0, stalled: false };
  if (perHunt === undefined) return { hunts: undefined, stalled: true, missing: true };
  if (!(perHunt > 0)) return { hunts: undefined, stalled: true };
  return { hunts: Math.ceil(needed / perHunt - 1e-9), stalled: false };
}

export interface RepairRow {
  level: number;
  fragments: number;
  tinyPlatinumBars: number;
  riftCircuitry: number;
}

export interface Repair {
  rows: RepairRow[];
  totals: Omit<RepairRow, 'level'>;
  /** Battery Fragments still to earn after the ones you have. */
  fragmentsShort: number;
  /** Cycles of this plan to earn them: 0 if you have enough, undefined if the plan earns none. */
  cycles: number | undefined;
}

/** Repairing every level above `highest` up to `target`, and the cycles it takes to earn the fragments. */
export function repairPlan(highest: number, target: number, fragmentsHave: number, fragmentsPerCycle: number): Repair {
  const rows: RepairRow[] = [];
  for (let n = Math.max(2, highest + 1); n <= Math.min(MAX_BATTERY, target); n++) {
    rows.push({ level: n, ...battery(n).repair });
  }
  const totals = {
    fragments: rows.reduce((sum, row) => sum + row.fragments, 0),
    tinyPlatinumBars: rows.reduce((sum, row) => sum + row.tinyPlatinumBars, 0),
    riftCircuitry: rows.reduce((sum, row) => sum + row.riftCircuitry, 0),
  };
  const fragmentsShort = Math.max(0, totals.fragments - Math.max(0, fragmentsHave));
  if (fragmentsShort === 0) return { rows, totals, fragmentsShort, cycles: 0 };
  return {
    rows,
    totals,
    fragmentsShort,
    cycles: fragmentsPerCycle > 0 ? Math.ceil(fragmentsShort / fragmentsPerCycle - 1e-9) : undefined,
  };
}

/** Toast's cheese for each battery level, from Nadeko's advice in the sheet. */
export const SUGGESTED_CHEESE: Record<number, string> = {
  10: 'rift_onyx_cheese',
  9: 'rift_rumble_cheese',
  8: 'rift_rumble_cheese',
  7: 'rift_master_cheese',
  6: 'rift_master_cheese',
  5: 'brie_string_cheese',
  4: 'brie_string_cheese',
  3: 'brie_string_cheese',
  2: 'brie_string_cheese',
  1: 'brie_string_cheese',
};
