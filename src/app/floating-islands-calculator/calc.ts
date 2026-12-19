// Floating Islands island-run simulator.
//
// Ported from 50's "Floating Islands Sim" (v1.6, September 2021). An island is four tiles of 10 steps each. Every
// hunt the sim moves the expected number of steps (catches move you forward, a Shrine and Bottled Wind add a
// step, a miss adds a red step), and adds the expected Sky Glass, Sky Ore and curds for the tiles reached so far.
// When steps and red steps fill the island's 40, the boss comes out: a warden at low altitude, the island's Paragon
// at high altitude. Each failed attempt at it costs a hunt and knocks you back a step. Once it's caught, the hunter
// walks on to the treasure at 40 steps. Everything is an average: one row per hunt, no randomness.

import { catchRate as trapCatchRate } from '@/lib/catch-rate/engine';

export const TILES = ['-', 'glass', 'ore', 'curd', 'cache', 'pirates', 'shrine'] as const;
export type Tile = (typeof TILES)[number];

export const TILE_LABELS: Record<Tile, string> = {
  '-': 'Empty',
  glass: 'Sky Glass',
  ore: 'Sky Ore',
  curd: 'Cloud Curd',
  cache: 'Loot Cache',
  pirates: 'Sky Pirates',
  shrine: 'Shrine',
};

/** Hunts the sim runs, as in the sheet. */
export const HUNTS = 75;
/** Steps to the warden: four tiles of 10. */
export const ISLAND_STEPS = 40;
const TILE_STEPS = 10;

/** Steps add up from fractions, so "reached 40" allows for rounding. */
const EPSILON = 1e-9;

export interface SimOptions {
  tiles: readonly [Tile, Tile, Tile, Tile];
  highAltitude: boolean;
  /** Chance to catch a mouse on the island, 0–1. */
  catchRate: number;
  /** Chance to catch the island's boss (warden or Paragon), 0–1. */
  wardenCatchRate: number;
  /** Chance per hunt to catch a mouse that drops Sky Glass and Sky Ore, 0–1. */
  resourceCatchRate: number;
  /** Bottled Wind armed before the treasure. */
  windBeforeTreasure: boolean;
  /** Bottled Wind armed at the treasure, after the warden. */
  windAfterTreasure: boolean;
}

/** Walking the island, hunting the boss, walking on after catching it, and at the treasure. */
export type Phase = 'island' | 'warden' | 'past-warden' | 'treasure';

export interface HuntRow {
  /** 0 for the first hunt. */
  hunt: number;
  /** Where the hunt starts. */
  steps: number;
  redSteps: number;
  /** 1–4. */
  tile: number;
  phase: Phase;
  glass: number;
  ore: number;
  cloudCurd: number;
  corsairsCurd: number;
}

export interface Drops {
  glass: number;
  ore: number;
  cloudCurd: number;
  corsairsCurd: number;
}

export const DROPS: { key: keyof Drops; name: string; href: string }[] = [
  { key: 'glass', name: 'Sky Glass', href: '/items/floating-islands-cloud-gem-stat-item' },
  { key: 'ore', name: 'Sky Ore', href: '/items/floating-islands-sky-ore-stat-item' },
  { key: 'cloudCurd', name: 'Cloud Curd', href: '/items/cloud-curd-crafting-item' },
  { key: 'corsairsCurd', name: "Corsair's Curd", href: '/items/sky-pirate-cheese-curd-crafting-item' },
];

export interface Retreat {
  /** Hunts before retreating, the first `hunts` rows; null when the sim never gets there. */
  hunts: number | null;
  total: Drops;
  perHunt: Drops;
}

/** Hunts taken before each point of the island; null when it isn't reached within the island's hunts. */
export interface Milestones {
  /** Hunts before the boss comes out. */
  encounter: number | null;
  /** Hunts up to and including the one that catches the boss. */
  defeat: number | null;
  /** Hunts before standing at the treasure. */
  treasure: number | null;
}

export interface SimResult {
  /** One per hunt, HUNTS of them. */
  rows: HuntRow[];
  milestones: Milestones;
  /** Average attempts the boss takes, rounded to whole hunts. Infinity when it can't be caught. */
  wardenAttempts: number;
  /** Stay for all 75 hunts. */
  noRetreat: Retreat;
  /** Leave on reaching the treasure. */
  treasureRetreat: Retreat;
  /** Leave once the boss is caught. */
  wardenRetreat: Retreat;
}

const EMPTY_DROPS: Drops = { glass: 0, ore: 0, cloudCurd: 0, corsairsCurd: 0 };

function sumDrops(rows: HuntRow[]): Drops {
  return rows.reduce(
    (sum, row) => ({
      glass: sum.glass + row.glass,
      ore: sum.ore + row.ore,
      cloudCurd: sum.cloudCurd + row.cloudCurd,
      corsairsCurd: sum.corsairsCurd + row.corsairsCurd,
    }),
    EMPTY_DROPS,
  );
}

function divideDrops(drops: Drops, by: number): Drops {
  if (by <= 0) return EMPTY_DROPS;
  return {
    glass: drops.glass / by,
    ore: drops.ore / by,
    cloudCurd: drops.cloudCurd / by,
    corsairsCurd: drops.corsairsCurd / by,
  };
}

/**
 * The drops of the first `hunts` rows, exactly the hunts the table shows before retreating. The sheet summed one
 * row more than it divided by.
 */
function retreatAfter(rows: HuntRow[], hunts: number | null): Retreat {
  if (hunts === null) return { hunts: null, total: EMPTY_DROPS, perHunt: EMPTY_DROPS };
  const total = sumDrops(rows.slice(0, hunts));
  return { hunts, total, perHunt: divideDrops(total, hunts) };
}

const clampSteps = (steps: number) => Math.max(Math.min(ISLAND_STEPS, steps), 0);

export function simulate(options: SimOptions): SimResult {
  const { tiles, catchRate: cr, wardenCatchRate, resourceCatchRate: resourceCr } = options;
  const windBefore = options.windBeforeTreasure ? 1 : 0;
  const windAfter = options.windAfterTreasure ? 1 : 0;
  const altitude = options.highAltitude ? 1 : 0;

  // The sheet spends one hunt on the boss however many attempts it takes, and knocks the hunter back the expected
  // 1 / rate − 1 failed attempts. Here the attempts take hunts: the average, rounded to whole hunts, each failure a
  // step back, with the catch absorbing what rounding left over so the steps lost stay the sheet's average.
  const catchable = wardenCatchRate > 0;
  const attempts = catchable ? Math.max(1, Math.round(1 / wardenCatchRate)) : Infinity;
  const expectedFailures = catchable ? 1 / wardenCatchRate - 1 : Infinity;

  // Tiles of a kind on the first `tile` tiles.
  const countUpTo = (kind: Tile, tile: number) => tiles.slice(0, tile).filter((t) => t === kind).length;

  // One row past the last hunt, so a milestone reached on the last hunt still counts; it's dropped at the end.
  const rows: HuntRow[] = [];
  let steps = 0;
  let redSteps = 0;
  let phase: Phase = 'island';
  let attemptsLeft = 0;

  for (let hunt = 0; hunt <= HUNTS; hunt++) {
    if (hunt > 0) {
      const prev = rows[hunt - 1];
      const shrine = countUpTo('shrine', prev.tile) >= 1 ? 1 : 0;
      const speed = shrine + windBefore + 1;

      if (prev.phase === 'island') {
        steps = clampSteps(prev.steps + cr * speed);
        redSteps = Math.min(ISLAND_STEPS - steps, prev.redSteps + (1 - cr));
        if (steps + redSteps >= ISLAND_STEPS - EPSILON) {
          phase = 'warden';
          attemptsLeft = attempts;
        }
      } else if (prev.phase === 'warden') {
        attemptsLeft -= 1;
        const caught = attemptsLeft <= 0;
        steps = clampSteps(prev.steps + (caught ? speed - (expectedFailures - (attempts - 1)) : -1));
        redSteps = ISLAND_STEPS - steps;
        if (caught) phase = steps >= ISLAND_STEPS - EPSILON ? 'treasure' : 'past-warden';
      } else if (prev.phase === 'past-warden') {
        // After the boss a miss knocks the hunter back a step.
        steps = clampSteps(prev.steps + cr * speed - (1 - cr));
        redSteps = Math.min(ISLAND_STEPS - steps, prev.redSteps + (1 - cr));
        if (steps >= ISLAND_STEPS - EPSILON) phase = 'treasure';
      } else {
        // At the treasure the hunter stays put. The sheet let misses walk them back off it.
        steps = ISLAND_STEPS;
        redSteps = 0;
      }
    }

    // Reaching the treasure allows for rounding, so a hunt can arrive a hair short of 40. Snap it there, and take the
    // Bottled Wind setting from the phase, so the arriving hunt's loot uses the treasure's wind like the rest.
    if (phase === 'treasure') steps = ISLAND_STEPS;
    const tile = Math.min(3, Math.floor(steps / TILE_STEPS)) + 1;
    const wind = phase === 'treasure' ? windAfter : windBefore;
    const base = 2 ** countUpTo('cache', tile) * (altitude + 1);
    const curds = countUpTo('curd', tile);
    const pirates = countUpTo('pirates', tile);
    const atWarden = phase === 'warden';

    rows.push({
      hunt,
      steps,
      redSteps,
      tile,
      phase,
      glass: atWarden ? 0 : (2 ** countUpTo('glass', tile) * base + wind) * resourceCr,
      ore: atWarden ? 0 : (2 ** countUpTo('ore', tile) * base + wind) * resourceCr,
      cloudCurd: atWarden || curds === 0 ? 0 : (base * 2 * curds + wind) * cr,
      corsairsCurd: atWarden || pirates === 0 ? 0 : (base * 2 * pirates + wind) * resourceCr,
    });
  }

  const first = (test: (row: HuntRow) => boolean) => {
    const index = rows.findIndex(test);
    return index === -1 ? null : index;
  };
  const milestones: Milestones = {
    // The boss has to come out on one of the island's hunts; the others count arriving after the last hunt.
    encounter: first((row) => row.phase === 'warden' && row.hunt < HUNTS),
    defeat: first((row) => row.phase === 'past-warden' || row.phase === 'treasure'),
    treasure: first((row) => row.phase === 'treasure'),
  };
  rows.pop();

  const total = sumDrops(rows);
  return {
    rows,
    milestones,
    wardenAttempts: attempts,
    noRetreat: { hunts: HUNTS, total, perHunt: divideDrops(total, HUNTS) },
    treasureRetreat: retreatAfter(rows, milestones.treasure),
    wardenRetreat: retreatAfter(rows, milestones.defeat),
  };
}

/** The boss at the end of an island, with the island's power type. */
export interface Boss {
  kind: 'warden' | 'paragon';
  /** The mice that can show up; the four wardens share their stats. */
  mice: { type: string; name: string }[];
  power: number;
  /** Effectiveness of the island's power type, as a multiplier. */
  effectiveness: number;
}

/** The chance to catch the boss with a trap of the island's power type. */
export function bossCatchRate(boss: Boss, power: number, luck: number): number {
  return trapCatchRate(boss.effectiveness, power, luck, boss.power);
}

/** One mouse on an island, as the catch rate data has it. */
export interface IslandMouse {
  type: string;
  name: string;
  power: number;
  /** Effectiveness of the island's power type, as a multiplier (1 = 100%). */
  effectiveness: number;
  /** Attraction rate, 0–1. */
  rate: number;
  /** Drops Sky Glass and Sky Ore. The cloud mice, Daydreamer and Kite Flyer, don't. */
  dropsResources: boolean;
}

export interface IslandRates {
  /** Average catch rate across the island's mice, weighted by attraction. */
  catchRate: number;
  /** Chance per hunt to catch a mouse that drops Sky Glass and Sky Ore. */
  resourceCatchRate: number;
  /** Each mouse's own catch rate, in the order given. */
  mice: { type: string; catchRate: number }[];
}

/**
 * The CREsim tab: each mouse's catch rate with the trap's power and luck, averaged by attraction rate. On a low
 * altitude island the cloud mice count towards the catch rate but not towards resource catches.
 */
export function islandRates(mice: IslandMouse[], power: number, luck: number): IslandRates {
  const totalRate = mice.reduce((sum, mouse) => sum + mouse.rate, 0);
  const rates = mice.map((mouse) => ({
    type: mouse.type,
    catchRate: trapCatchRate(mouse.effectiveness, power, luck, mouse.power),
  }));
  if (totalRate <= 0) return { catchRate: 0, resourceCatchRate: 0, mice: rates };

  let all = 0;
  let resource = 0;
  mice.forEach((mouse, i) => {
    const weighted = mouse.rate * rates[i].catchRate;
    all += weighted;
    if (mouse.dropsResources) resource += weighted;
  });
  return { catchRate: all / totalRate, resourceCatchRate: resource / totalRate, mice: rates };
}

/** The mice the sheet treats as not dropping resources. */
export const CLOUD_MICE = new Set(['daydreamer', 'kite_flyer']);

/*
 * The reroll tables tab: the chance a fresh board fits a goal, from 15,000 boards generated per setup with the
 * sheet's board generator script. Index 0 is Oculus level 1. Making the first board counts as a reroll.
 */

export const OCULUS_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export interface RerollGoal {
  id: string;
  label: string;
  /** Chance per board by Oculus level, 0–1. */
  chance: readonly number[];
}

/** With four Shrines, as on a high altitude island. */
export const FOUR_SHRINE_GOALS: RerollGoal[] = [
  {
    id: 'stack-either',
    label: '3 stacked multipliers on Sky Glass or Sky Ore',
    chance: [
      0, 0, 0.07313333333333333, 0.2684, 0.27, 0.2708, 0.5605333333333333, 0.46286666666666665, 0.6479333333333334,
    ],
  },
  {
    id: 'stack-either-cache',
    label: '3 stacked multipliers on Sky Glass or Sky Ore, at least 1 a Loot Cache',
    chance: [
      0, 0, 0, 0.20186666666666667, 0.21306666666666665, 0.21013333333333334, 0.3963333333333333, 0.3108, 0.5582,
    ],
  },
  {
    id: 'stack-one',
    label: '3 stacked multipliers on one chosen resource (Sky Glass or Sky Ore)',
    chance: [
      0, 0, 0.03553333333333333, 0.1456, 0.14566666666666667, 0.14, 0.35446666666666665, 0.27286666666666665,
      0.39873333333333333,
    ],
  },
  {
    id: 'pirates',
    label: "3 Corsair's Curd buffs",
    chance: [0, 0, 0, 0, 0, 0, 0, 0.026266666666666667, 0.0864],
  },
];

export interface ShrineGoal {
  id: string;
  label: string;
  /** Chance per board by Shrine count (1–4), then Oculus level. */
  chance: Record<1 | 2 | 3 | 4, readonly number[]>;
}

export const SHRINE_GOALS: ShrineGoal[] = [
  {
    id: 'shrine-first-stacked',
    label: 'Shrine first, with at least 2 stacked resource tiles',
    chance: {
      4: [
        0.17693333333333333, 0.18006666666666668, 0.4468, 0.6802666666666667, 0.6846, 0.6774, 0.8843333333333333,
        0.8208666666666666, 0.8667333333333334,
      ],
      3: [
        0.1154, 0.1084, 0.3016666666666667, 0.4872666666666667, 0.4785333333333333, 0.4769333333333333, 0.6774, 0.6784,
        0.7395333333333334,
      ],
      2: [
        0.06386666666666667, 0.06593333333333333, 0.1826, 0.30566666666666664, 0.3012666666666667, 0.3032, 0.4468,
        0.4422, 0.5466666666666666,
      ],
      1: [
        0.028333333333333332, 0.028133333333333333, 0.0834, 0.14273333333333332, 0.138, 0.14146666666666666,
        0.22146666666666667, 0.21286666666666668, 0.26766666666666666,
      ],
    },
  },
  {
    id: 'shrine-first-any',
    label: 'Shrine first, with any 2 of the other 3 tiles filled',
    chance: {
      4: [0.4202, 0.593, 0.8650666666666667, 0.9450666666666667, 0.9869333333333333, 1, 1, 1, 1],
      3: [
        0.2846666666666667, 0.41813333333333336, 0.6654666666666667, 0.7637333333333334, 0.8418, 0.892,
        0.9357333333333333, 0.9366666666666666, 0.9364666666666667,
      ],
      2: [0.171, 0.25193333333333334, 0.4416, 0.5182, 0.5952, 0.6558666666666667, 0.7282, 0.7592666666666666, 0.7512],
      1: [
        0.078, 0.11893333333333334, 0.209, 0.2634666666666667, 0.30733333333333335, 0.3464, 0.4096666666666667,
        0.42433333333333334, 0.43933333333333335,
      ],
    },
  },
  {
    id: 'shrine-early-stacked',
    label: 'Shrine first or second, with 3 stacked tiles (curds and pirates count)',
    chance: {
      4: [
        0, 0, 0.036333333333333336, 0.14066666666666666, 0.14193333333333333, 0.15426666666666666, 0.34413333333333335,
        0.27986666666666665, 0.4524,
      ],
      3: [0, 0, 0.019266666666666668, 0.07866666666666666, 0.0832, 0.0948, 0.20693333333333333, 0.2154, 0.349],
      2: [
        0, 0, 0.010333333333333333, 0.042, 0.042866666666666664, 0.0508, 0.1148, 0.11873333333333333,
        0.24713333333333334,
      ],
      1: [
        0, 0, 0.0044666666666666665, 0.0182, 0.0168, 0.019933333333333334, 0.0476, 0.04766666666666667,
        0.10686666666666667,
      ],
    },
  },
  {
    id: 'shrine-early-any',
    label: 'Shrine first or second, with the other 3 tiles filled',
    chance: {
      4: [0.07326666666666666, 0.1774, 0.5346666666666666, 0.7366666666666667, 0.9032, 0.9826, 1, 1, 1],
      3: [
        0.044333333333333336, 0.10286666666666666, 0.33053333333333335, 0.49306666666666665, 0.6616, 0.8203333333333334,
        0.9869333333333333, 1, 1,
      ],
      2: [0.021666666666666667, 0.057, 0.183, 0.2868, 0.4118, 0.5492, 0.8052, 0.9091333333333333, 0.9724],
      1: [
        0.0066, 0.02033333333333333, 0.0792, 0.11753333333333334, 0.178, 0.2538666666666667, 0.43946666666666667,
        0.5434666666666667, 0.6538666666666667,
      ],
    },
  },
];

/** Boards to make, on average, to get one that fits: the first board plus rerolls. Null when none ever fit. */
export function averageRerolls(chance: number): number | null {
  return chance > 0 ? 1 / chance : null;
}
