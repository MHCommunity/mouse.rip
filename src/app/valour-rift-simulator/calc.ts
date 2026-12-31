import { catchRate } from '@/lib/catch-rate/engine';
import {
  BULWARK,
  SHADE,
  TERRIFIED_ADVENTURER,
  TOTAL_ECLIPSE,
  floorPool,
  type ValourRiftData,
} from '@/lib/valour-rift-mice';
import {
  BANDS,
  NORMAL_FLOOR_TYPES,
  bandIndex,
  eclipseLoot,
  eclipseStep,
  floorAt,
  floorCache,
  floorStart,
  lapOf,
  MAX_SPEED,
  siphonHunts,
} from '@/lib/valour-rift-tower';

export type FireMode = 'off' | 'eclipse' | 'all';
export type UltimateMode = 'none' | 'eclipse' | 'all';

export interface RunOptions {
  speed: number;
  /** Siphon level: 5 hunts a level for each Eclipse caught. */
  siphon: number;
  umbra: boolean;
  superSiphon: boolean;
  stringStepping: boolean;
  fire: FireMode;
  ultimate: UltimateMode;
  /** Rift power and luck on normal floors. */
  power: number;
  luck: number;
  /** Power and luck against the Eclipse, when the hunter changes setup for it. */
  eclipsePower: number;
  eclipseLuck: number;
  startStep: number;
  hunts: number;
  /** Stop climbing on reaching this floor; 0 for no retreat. */
  retreatFloor: number;
  /** Eclipses (counted from the bottom of the tower) after which the hunter buys a Speed level, and a Sync level. */
  speedUps?: number[];
  syncUps?: number[];
}

/** What a run can pick on a normal floor: cumulative attraction, the catch rate, and what the mouse does. */
interface Table {
  cumulative: Float64Array;
  rate: Float64Array;
  /** 0 any mouse, 1 the Terrified Adventurer, 2 the Bulwark of Ascent. */
  kind: Uint8Array;
}

const OTHER = 0;
const TERRIFIED = 1;
const BULWARK_KIND = 2;

/** The odds on every normal floor (by band, then floor type) and on the Eclipse, for these options. */
export function oddsFor(options: RunOptions, data: ValourRiftData) {
  const rateFor = (type: string, power: number, luck: number) => {
    const mouse = data.mice[type];
    return mouse ? catchRate(mouse.rift / 100, power, luck, mouse.power) : 0;
  };
  const sure = options.ultimate === 'all';
  const tables: Table[][] = BANDS.map((_, band) =>
    NORMAL_FLOOR_TYPES.map((floorType) => {
      const pool = floorPool(data, band, floorType, options.umbra);
      const total = pool.reduce((sum, entry) => sum + entry.rate, 0);
      const table: Table = {
        cumulative: new Float64Array(pool.length),
        rate: new Float64Array(pool.length),
        kind: new Uint8Array(pool.length),
      };
      let running = 0;
      pool.forEach((entry, i) => {
        running += entry.rate / total;
        table.cumulative[i] = running;
        table.rate[i] = sure ? 1 : rateFor(entry.type, options.power, options.luck);
        table.kind[i] = entry.type === TERRIFIED_ADVENTURER ? TERRIFIED : entry.type === BULWARK ? BULWARK_KIND : OTHER;
      });
      table.cumulative[pool.length - 1] = 1;
      return table;
    }),
  );
  const eclipse =
    options.ultimate === 'none'
      ? rateFor(options.umbra ? TOTAL_ECLIPSE : SHADE, options.eclipsePower, options.eclipseLuck)
      : 1;
  return { tables, eclipse };
}

/** Attraction-weighted catch rate on each floor type in each band, and against the Eclipse. */
export function catchRates(options: RunOptions, data: ValourRiftData) {
  const { tables, eclipse } = oddsFor(options, data);
  return {
    bands: tables.map((band) =>
      band.map(({ cumulative, rate }) => {
        let sum = 0;
        let previous = 0;
        cumulative.forEach((edge, i) => {
          sum += (edge - previous) * rate[i];
          previous = edge;
        });
        return sum;
      }),
    ),
    eclipse,
  };
}

export interface Run {
  floor: number;
  /** The highest Eclipse passed, counted from the bottom of the tower (TE5 is the fifth). */
  eclipse: number;
  hunts: number;
  /** Fragments without Ultimate Umbra, Cores with it, including Champion's Fire. */
  loot: number;
  terrified: number;
  bulwarkMisses: number;
  fire: number;
  ultimate: number;
}

/** A small, fast seeded generator (mulberry32), so a page shows the same results for the same entries. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** No run is anywhere near this long; it only stops a mistaken input from looping. */
const HUNT_LIMIT = 100_000;

/** One climb from the start step until the hunts run out (or the retreat floor). */
export function simulateRun(options: RunOptions, odds: ReturnType<typeof oddsFor>, random: () => number): Run {
  const { speed, umbra, stringStepping, fire, ultimate, retreatFloor } = options;
  const siphon = siphonHunts(options.siphon) * (options.superSiphon ? 2 : 1);
  let step = options.startStep;
  let left = options.hunts;
  const run: Run = { floor: 0, eclipse: 0, hunts: 0, loot: 0, terrified: 0, bulwarkMisses: 0, fire: 0, ultimate: 0 };

  // The floor, its bounds, and its odds only change when the step leaves the floor, so they're kept between hunts.
  let floor = 0;
  let bottom = 0;
  let top = -1;
  let wall = 0;
  let eclipseFloor = false;
  let table = odds.tables[0][0];
  let perCatch = speed;
  let climb = speed + 1;
  const speedUps = options.speedUps ?? [];
  const syncUps = options.syncUps ?? [];
  const steps = stringStepping ? 4 : 2;
  const pushback = umbra;
  const sureCatch = ultimate === 'all';
  const sureEclipse = ultimate !== 'none';
  const burnAll = fire === 'all';
  const burnEclipse = fire !== 'off';

  while (run.hunts < HUNT_LIMIT) {
    if (step < bottom || step >= top) {
      floor = floorAt(step);
      bottom = floorStart(floor);
      top = floorStart(floor + 1);
      const lap = lapOf(floor);
      wall = eclipseStep(lap);
      eclipseFloor = floor % 8 === 0;
      if (!eclipseFloor) table = odds.tables[bandIndex(floor)][(floor - 1) % 8];
    }
    if (left <= 0 || (retreatFloor > 0 && floor >= retreatFloor)) break;
    left--;
    run.hunts++;

    if (eclipseFloor) {
      if (burnEclipse) run.fire++;
      if (sureEclipse) run.ultimate++;
      if (sureEclipse || random() < odds.eclipse) {
        const eclipse = floor / 8;
        run.loot += eclipseLoot(eclipse) + (burnEclipse ? 1 : 0);
        left += siphon;
        // Upgrades bought after this Eclipse: a Speed level counts from the next catch, a Sync level adds 10 hunts.
        for (const at of speedUps) if (at === eclipse && perCatch < MAX_SPEED) climb = ++perCatch + 1;
        for (const at of syncUps) if (at === eclipse) left += 10;
        step += burnEclipse ? climb : perCatch;
      }
      continue;
    }

    if (burnAll) run.fire++;
    if (sureCatch) run.ultimate++;
    const roll = random();
    let i = 0;
    while (table.cumulative[i] < roll) i++;
    const kind = table.kind[i];

    if (sureCatch || random() < table.rate[i]) {
      const each = burnAll ? climb : perCatch;
      let gained = each;
      if (kind === TERRIFIED) {
        run.terrified++;
        gained = each * steps;
      }
      // A catch can't carry past the Eclipse: the climb waits there until the Eclipse is caught.
      step = Math.min(step + gained, wall);
    } else if (pushback) {
      if (kind === BULWARK_KIND) run.bulwarkMisses++;
      // Ultimate Umbra pushes the hunter back, but never below the floor they're on.
      step = Math.max(step - (kind === BULWARK_KIND ? 10 : 5), bottom);
    }
  }

  run.floor = floor;
  run.eclipse = Math.floor((floor - 1) / 8);
  return run;
}

export interface Chance {
  value: number;
  exactly: number;
  atLeast: number;
}

export interface Summary {
  runs: number;
  floor: number;
  eclipse: number;
  hunts: number;
  loot: number;
  sigils: number;
  secrets: number;
  terrified: number;
  bulwarkMisses: number;
  fire: number;
  ultimate: number;
  floors: Chance[];
  eclipses: Chance[];
}

function chances(values: number[]): Chance[] {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const sorted = [...counts.keys()].sort((a, b) => b - a);
  let above = 0;
  const rows = sorted.map((value) => {
    const count = counts.get(value)!;
    above += count;
    return { value, exactly: count / values.length, atLeast: above / values.length };
  });
  return rows.reverse();
}

/** Sigil Hunter and Secret Research each add half again to the floor cache. */
export interface CacheBoosts {
  sigilHunter: boolean;
  secretResearch: boolean;
}

/** Many seeded runs and what they add up to. */
export function simulate(
  options: RunOptions,
  data: ValourRiftData,
  runs: number,
  boosts: CacheBoosts = { sigilHunter: false, secretResearch: false },
  seed = 1,
): Summary {
  const odds = oddsFor(options, data);
  const random = seededRandom(seed);
  const all: Run[] = [];
  for (let i = 0; i < runs; i++) all.push(simulateRun(options, odds, random));
  const mean = (pick: (run: Run) => number) => all.reduce((sum, run) => sum + pick(run), 0) / runs;
  return {
    runs,
    floor: mean((run) => run.floor),
    eclipse: mean((run) => run.eclipse),
    hunts: mean((run) => run.hunts),
    loot: mean((run) => run.loot),
    sigils: mean((run) => floorCache(run.floor).sigils) * (boosts.sigilHunter ? 1.5 : 1),
    secrets: mean((run) => floorCache(run.floor).secrets) * (boosts.secretResearch ? 1.5 : 1),
    terrified: mean((run) => run.terrified),
    bulwarkMisses: mean((run) => run.bulwarkMisses),
    fire: mean((run) => run.fire),
    ultimate: mean((run) => run.ultimate),
    floors: chances(all.map((run) => run.floor)),
    eclipses: chances(all.map((run) => run.eclipse)),
  };
}
