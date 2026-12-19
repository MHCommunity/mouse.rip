// Moussu Picchu planner: how many hunts and how much cheese it takes to farm Dragon Scales.
//
// Ported from chro's "Moussu Picchu Calculator" spreadsheet (v1.0, 2021), "Method 1: balancing both sides". The
// route it plans:
//
//   1. Hunt Glowing Gruyere for the Windy and Rainy Potions that make the Windy and Rainy Cheese below.
//   2. Farm the stronger side's vine (Arcanevine with Windy Cheese, or Shadowvine with Rainy Cheese).
//   3. Farm the other vine, ending with that element at 100%.
//   4. Switch back to the stronger side's cheese until wind and rain meet.
//   5. Craft Dragonvine Cheese and hunt it until both elements reach 100%, lighting the Fire Bowl on the way up.
//   6. Keep hunting Dragonvine at Storm max until you have the Dragon Scales you want.
//
// The sheet's intensity rules (its "Reference" table): each catch with an element's cheese raises it by 3% (6%
// with the Forecaster Base), a miss lowers it by 2% (10% for that phase's boss), a hunt that attracts nothing lowers
// it by 3%, and the element you aren't feeding drops 3% every hunt. Dragonvine raises both at once. A lit Fire Bowl
// stops intensity falling. Two figures aren't the sheet's. Missing Ful'Mina costs 15%, as MHWiki and Silvermane's guide
// both have it, where the sheet uses 10% for every boss. And with real catch rates, the element you aren't feeding
// loses what the guide says each hunt does to it: 3% for a catch, 2% for a miss, and 3% when nothing is attracted.
// The sheet's flat 3% is still the fallback for a phase given without odds. A third: the sheet lets an element sit at
// 100% whenever catches there would add more than misses take away, but intensity stops at 100%, so every miss at max
// drops it back into high.
//
// A few of the sheet's formulas don't do what its notes say, and this follows the notes: catches while climbing
// count the catch rate, equalising stops gaining once a phase is full, the Dragonvine used climbing to Storm max is
// counted, vines are only crafted for the Dragonvine you don't already have, and the Arcanevine count uses
// Arcanevines.
//
// It also goes further than the sheet in a few places. Crafts and potions come in whole batches, so vines and potions
// are rounded up to the next full recipe. A goal the bag already meets needs no hunts at all. Wind and rain carry over
// from step to step: the sheet starts equalising from 0%, but the stronger side starts from wherever its vine run left
// it, less 3% for every hunt of the other side's run. And when the side the sheet would take to 100% can't get there but
// the other side can, the two swap; when neither route can finish, the plan says which phase stalls instead of adding
// up hunts that never end.

import { estimate, type Estimate, type Setup } from '@/lib/catch-rate/engine';
import type { Catalog } from '@/lib/catch-rate/data';

export type Level = 'low' | 'medium' | 'high' | 'max';
export const LEVELS: readonly Level[] = ['low', 'medium', 'high', 'max'];

/** Where each phase below max ends, as a share of 100% intensity. */
export const LEVEL_TOP = { low: 0.35, medium: 0.8, high: 1 } as const;

export const CATCH_GAIN = 0.03;
export const FORECASTER_CATCH_GAIN = 0.06;
export const MISS_LOSS = 0.02;
export const BOSS_MISS_LOSS = 0.1;
/** Ful'Mina's miss costs more than the Wind Warrior's or the Rainmancer's. */
export const FUL_MINA_MISS_LOSS = 0.15;
export const NO_ATTRACTION_LOSS = 0.03;
/** What the element you aren't using loses each hunt, in the sheet's flat rule. */
export const IDLE_LOSS = 0.03;
/** What the element you aren't using loses on a catch with the other side's cheese. */
export const IDLE_CATCH_LOSS = 0.03;

/** The Storm Condenser Base stops intensity from rising. */
export const CONDENSER_BASE = 'picchu_freeze_base';
/**
 * Bases that switch between Forecasting Mode (as the Forecaster Base) and Condensing Mode (as the Storm Condenser
 * Base). The route only climbs, which Condensing Mode can't do, so it plans them in Forecasting Mode.
 */
export const DUAL_MODE_BASES: ReadonlySet<string> = new Set(['chrome_stormcaster_base', 'ultimate_chrome_base']);

/** How far a catch raises the element being fed, with this base. */
export function catchGainFor(base: string): number {
  if (base === CONDENSER_BASE) return 0;
  return base === 'forecaster_base' || DUAL_MODE_BASES.has(base) ? FORECASTER_CATCH_GAIN : CATCH_GAIN;
}

/** Each phase's boss, whose misses cost the most intensity. */
export const BOSS = { wind: 'wind_warrior', rain: 'rainmancer', storm: 'ful_mina_mountain_queen' } as const;

/** Loot per catch from MHCT (see moussuPicchuLoot), which the sheet looked up by hand. */
export interface LootRates {
  /** Vines per catch with Windy (Arcanevine) or Rainy (Shadowvine) Cheese, by that element's phase. */
  vines: Record<'arcane' | 'shadow', Record<Level, number>>;
  /** Dragon Scales per catch with Dragonvine Cheese, by storm phase. */
  scales: Record<Level, number>;
  /** Windy and Rainy Potions per catch with Glowing Gruyere. */
  potions: { windy: number; rainy: number };
}

/** Six of each vine make three Dragonvine Cheese, or five with Magic Essence. */
export const VINES_PER_CRAFT = 6;
export const DRAGONVINE_PER_CRAFT = 3;
export const DRAGONVINE_PER_CRAFT_WITH_ESSENCE = 5;

/** A potion makes two cheese with Gouda, three with SUPER|brie+ or Glowing Gruyere. */
export const CHEESE_PER_POTION = 2;
export const CHEESE_PER_POTION_WITH_SB = 3;

/** What one hunt does, as shares of all hunts (they add up to 1). */
export interface Odds {
  catch: number;
  /** Fail to catch the phase's boss. */
  bossMiss: number;
  /** Fail to catch anything else. */
  miss: number;
  /** Nothing attracted. */
  noAttraction: number;
}

/** A phase as the planner sees it: how often it catches, and how far one hunt moves intensity. */
export interface Step {
  catchRate: number;
  /** Intensity change per hunt, as a share of 100%. */
  gain: number;
  /** Intensity change per hunt while the Fire Bowl is lit. Only Dragonvine phases need it. */
  litGain?: number;
  /** What the element you aren't feeding loses per hunt. Left out, it's the sheet's flat 3%. */
  idleLoss?: number;
  /**
   * What a hunt loses at 100%, where a catch has nothing left to add. Only the max phase needs it. Left out, it's
   * whatever `gain` loses.
   */
  fall?: number;
  /**
   * Everything a hunt can do to the element, when the odds are known. With these for both high and max, the time
   * spent out of max is worked out outcome by outcome (see highShareAtTop).
   */
  moves?: Move[];
}

/** One thing a hunt can do to the element being fed: how likely it is, and how far intensity moves. */
export interface Move {
  chance: number;
  change: number;
}

const idleLossOf = (step: Step) => step.idleLoss ?? IDLE_LOSS;

/** Odds for one hunt, from the catch rate estimator's result. */
export function oddsFromEstimate(result: Estimate, boss?: string): Odds {
  let caught = 0;
  let bossMiss = 0;
  let miss = 0;
  for (const mouse of result.mice) {
    const attracted = mouse.attraction / 100;
    const catches = mouse.catches / 100;
    caught += catches;
    if (mouse.type === boss) bossMiss += attracted - catches;
    else miss += attracted - catches;
  }
  return { catch: caught, bossMiss, miss, noAttraction: Math.max(0, 1 - caught - bossMiss - miss) };
}

/** Odds for one setup in a Moussu Picchu phase, or undefined when there's no trap or no attraction data. */
export function oddsFor(catalog: Catalog, setup: Setup, boss?: string): Odds | undefined {
  const result = estimate(setup, catalog);
  return result ? oddsFromEstimate(result, boss) : undefined;
}

/** How far one hunt moves the intensity of the element being fed. `catchGain` is what a catch adds (`catchGainFor`). */
export function intensityPerHunt(odds: Odds, catchGain: number, fireBowlLit = false, boss?: string): number {
  const gain = odds.catch * catchGain;
  if (fireBowlLit) return gain;
  const bossMissLoss = boss === BOSS.storm ? FUL_MINA_MISS_LOSS : BOSS_MISS_LOSS;
  return gain - odds.miss * MISS_LOSS - odds.bossMiss * bossMissLoss - odds.noAttraction * NO_ATTRACTION_LOSS;
}

/**
 * How far one hunt lowers the element you aren't feeding. Wind and rain bosses only cost their own side extra, so a
 * boss miss counts as a plain miss here.
 */
export function idleLossPerHunt(odds: Odds): number {
  return (
    odds.catch * IDLE_CATCH_LOSS + (odds.miss + odds.bossMiss) * MISS_LOSS + odds.noAttraction * NO_ATTRACTION_LOSS
  );
}

/** `boss` is the phase's boss, as given to `oddsFor`: it sets what a boss miss costs. */
export function toStep(odds: Odds, catchGain: number, boss?: string): Step {
  return {
    catchRate: odds.catch,
    gain: intensityPerHunt(odds, catchGain, false, boss),
    litGain: intensityPerHunt(odds, catchGain, true, boss),
    idleLoss: idleLossPerHunt(odds),
    fall: -intensityPerHunt(odds, 0, false, boss),
    moves: [
      { chance: odds.catch, change: catchGain },
      { chance: odds.miss, change: -MISS_LOSS },
      { chance: odds.bossMiss, change: -(boss === BOSS.storm ? FUL_MINA_MISS_LOSS : BOSS_MISS_LOSS) },
      { chance: odds.noAttraction, change: -NO_ATTRACTION_LOSS },
    ],
  };
}

export function levelAt(intensity: number): Level {
  if (intensity < LEVEL_TOP.low) return 'low';
  if (intensity < LEVEL_TOP.medium) return 'medium';
  if (intensity < LEVEL_TOP.high) return 'high';
  return 'max';
}

const CLIMB: readonly Exclude<Level, 'max'>[] = ['low', 'medium', 'high'];

/**
 * Share of hunts spent in high once an element has reached max: none if nothing lowers it there, otherwise the share
 * that balances high's climb against max's fall. Intensity can't pass 100%, so a catch at max adds nothing and only
 * the misses count.
 */
export function highShareAtTop(high: Step, max: Step): number {
  const fall = max.fall ?? -max.gain;
  if (fall <= 0) return 0;
  if (high.gain <= 0) return 1;
  if (high.moves && max.moves) return shareBelowMax(high.moves, max.moves);
  // Without the odds, balance the averages. This runs a few percent low: it takes no account of a catch near the
  // top wasting part of its gain, or of one bad miss taking several catches to undo.
  return Math.min(1, fall / (high.gain + fall));
}

/**
 * The share of hunts spent below max, from what each hunt can do. A miss at max drops the element by a set amount,
 * and it takes some number of hunts to climb back, during which more misses can push it further down. This works
 * out that number for every percent of intensity, then averages over the misses that start a drop.
 *
 * It was checked against a hunt-by-hunt simulation and agrees to within a percent. Below 80% the element is really
 * in the medium phase; this keeps using the high phase's odds there, which only matters for a trap that misses most
 * of the time.
 */
function shareBelowMax(high: Move[], max: Move[]): number {
  const TOP = 100;
  const percent = (change: number) => Math.round(change * 100);
  // back[i]: expected hunts to return to 100% from i%.
  const back: number[] = Array.from({ length: TOP + 1 }, () => 0);
  for (let sweep = 0; sweep < 5000; sweep++) {
    let moved = 0;
    for (let i = TOP - 1; i >= 0; i--) {
      let hunts = 1;
      let stay = 0;
      for (const { chance, change } of high) {
        const to = Math.min(TOP, Math.max(0, i + percent(change)));
        if (to === i) stay += chance;
        else hunts += chance * back[to];
      }
      const next = stay < 1 ? hunts / (1 - stay) : Infinity;
      moved = Math.max(moved, Math.abs(next - back[i]));
      back[i] = next;
    }
    if (moved < 1e-9) break;
  }
  const away = max.reduce(
    (sum, { chance, change }) => (change < 0 ? sum + chance * back[Math.max(0, TOP + percent(change))] : sum),
    0,
  );
  return Number.isFinite(away) ? away / (1 + away) : 1;
}

/** Hunts to collect `amount` of a drop while bouncing between high and max. */
export function huntsAtTop(amount: number, high: Step, max: Step, perCatch: Record<Level, number>): number {
  if (amount <= 0) return 0;
  const share = highShareAtTop(high, max);
  const perHunt = (1 - share) * max.catchRate * perCatch.max + share * high.catchRate * perCatch.high;
  return perHunt > 0 ? amount / perHunt : Infinity;
}

export interface Farming {
  /** Hunts with this element's cheese, from 0% intensity. */
  hunts: number;
  /** Hunts of those spent climbing from 0% to 100%. */
  climbHunts: number;
  /** Whether the element got to 100%. */
  reachedMax: boolean;
  /** Where the element ends, as a share of 100%. */
  intensity: number;
  /** The phase that loses intensity and stops the climb, if one does. */
  stalledAt?: Exclude<Level, 'max'>;
  /** How far the other element falls over these hunts. */
  idleLost: number;
}

/**
 * Hunts to farm `amount` vines with one element's cheese, starting from 0%. With `toMax`, keeps hunting until the
 * element reaches 100% even once there are enough vines.
 */
export function farmVines(
  amount: number,
  steps: Record<Level, Step>,
  perCatch: Record<Level, number>,
  toMax = false,
): Farming {
  let intensity = 0;
  let left = Math.max(0, amount);
  let hunts = 0;
  let idleLost = 0;
  for (const level of CLIMB) {
    if (left <= 0 && !toMax) return { hunts, climbHunts: hunts, reachedMax: false, intensity, idleLost };
    const step = steps[level];
    const perHunt = step.catchRate * perCatch[level];
    if (step.gain <= 0) {
      // Stuck below the top: the rest comes from this phase, and max is never reached. Intensity hovers where the
      // phase starts, held up by the climb of the phase below.
      const more = left > 0 ? (perHunt > 0 ? left / perHunt : Infinity) : 0;
      return {
        hunts: hunts + more,
        climbHunts: Infinity,
        reachedMax: false,
        intensity,
        stalledAt: level,
        idleLost: idleLost + more * idleLossOf(step),
      };
    }
    const toTop = (LEVEL_TOP[level] - intensity) / step.gain;
    const toFinish = perHunt > 0 ? left / perHunt : Infinity;
    const taken = toMax ? toTop : Math.min(toTop, toFinish);
    hunts += taken;
    idleLost += taken * idleLossOf(step);
    left -= taken * perHunt;
    intensity = taken < toTop ? intensity + taken * step.gain : LEVEL_TOP[level];
  }
  const climbHunts = hunts;
  const atTop = huntsAtTop(left, steps.high, steps.max, perCatch);
  const share = highShareAtTop(steps.high, steps.max);
  return {
    hunts: hunts + atTop,
    climbHunts,
    reachedMax: true,
    intensity: 1,
    idleLost: idleLost + atTop * (share * idleLossOf(steps.high) + (1 - share) * idleLossOf(steps.max)),
  };
}

export interface Equalising {
  hunts: number;
  /** Where wind and rain meet. */
  intensity: number;
}

/**
 * Hunts with the stronger side's cheese, starting from `start` (a share of 100%) while the other element sits at 100%
 * and fades, until the two meet.
 */
export function equalise(steps: Record<Level, Step>, start = 0): Equalising {
  let rising = Math.max(0, start);
  let falling = 1;
  let hunts = 0;
  if (rising >= falling) return { hunts, intensity: falling };
  for (const level of CLIMB) {
    if (rising >= LEVEL_TOP[level]) continue;
    // Intensity can't drop below 0%, so a side that can't climb just waits for the other to come down.
    const gain = Math.max(0, steps[level].gain);
    const idle = idleLossOf(steps[level]);
    const toMeet = gain + idle > 0 ? (falling - rising) / (gain + idle) : Infinity;
    const toTop = gain > 0 ? (LEVEL_TOP[level] - rising) / gain : Infinity;
    if (toMeet <= toTop) {
      hunts += toMeet;
      return { hunts, intensity: rising + gain * toMeet };
    }
    hunts += toTop;
    rising = LEVEL_TOP[level];
    falling -= idle * toTop;
  }
  return { hunts, intensity: rising };
}

export interface StormClimb {
  /** Dragonvine hunts from where the elements met to 100%. */
  hunts: number;
  scales: number;
  /** Fire Bowl Fuel burned on the way up. */
  fuel: number;
  /** The phase that loses intensity and stops the climb, if one does. */
  stalledAt?: Exclude<Level, 'max'>;
}

/**
 * Dragonvine hunts from `start` to 100% on both elements. The Fire Bowl is lit from `fuelAt` (a share of 100%) on;
 * null leaves it out.
 */
export function climbStorm(
  start: number,
  steps: Record<Level, Step>,
  fuelAt: number | null,
  perCatch: Record<Level, number>,
): StormClimb {
  let intensity = start;
  let hunts = 0;
  let scales = 0;
  let fuel = 0;
  for (const level of CLIMB) {
    const top = LEVEL_TOP[level];
    if (intensity >= top) continue;
    // A phase splits in two where the Fire Bowl is lit.
    const stops = fuelAt !== null && fuelAt > intensity && fuelAt < top ? [fuelAt, top] : [top];
    for (const stop of stops) {
      const lit = fuelAt !== null && intensity >= fuelAt;
      const step = steps[level];
      const gain = lit ? (step.litGain ?? step.gain) : step.gain;
      if (gain <= 0) return { hunts: Infinity, scales, fuel, stalledAt: level };
      const taken = (stop - intensity) / gain;
      hunts += taken;
      scales += taken * step.catchRate * perCatch[level];
      if (lit) fuel += taken;
      intensity = stop;
    }
  }
  return { hunts, scales, fuel };
}

/** Dragonvine hunts at Storm max for `amount` scales, and the fuel they burn. */
export function farmScales(
  amount: number,
  steps: Record<Level, Step>,
  fuelLit: boolean,
  perCatch: Record<Level, number>,
): { hunts: number; fuel: number } {
  if (amount <= 0) return { hunts: 0, fuel: 0 };
  const lit = (step: Step): Step =>
    fuelLit ? { ...step, gain: step.litGain ?? step.gain, fall: 0, moves: undefined } : step;
  const hunts = huntsAtTop(amount, lit(steps.high), lit(steps.max), perCatch);
  return { hunts, fuel: fuelLit ? hunts : 0 };
}

/** Whole batches of a recipe that make at least `amount`. Hunt counts are averages, so a hair over a batch is noise. */
export function batchesFor(amount: number, perBatch: number): number {
  return amount > 0 ? Math.ceil(amount / perBatch - 1e-9) : 0;
}

/** Each vine needed to craft `dragonvine` Dragonvine Cheese, in whole crafts. */
export function vinesFor(dragonvine: number, magicEssence: boolean): number {
  const perCraft = magicEssence ? DRAGONVINE_PER_CRAFT_WITH_ESSENCE : DRAGONVINE_PER_CRAFT;
  return batchesFor(dragonvine, perCraft) * VINES_PER_CRAFT;
}

/** Potions needed to make `cheese` Windy or Rainy Cheese. One potion is one craft. */
export function potionsFor(cheese: number, superBrie: boolean): number {
  return batchesFor(cheese, superBrie ? CHEESE_PER_POTION_WITH_SB : CHEESE_PER_POTION);
}

/** Glowing Gruyere hunts to farm both potions at once. */
export function potionHunts(windy: number, rainy: number, catchRate: number, perCatch: LootRates['potions']): number {
  if (windy <= 0 && rainy <= 0) return 0;
  if (catchRate <= 0) return Infinity;
  return Math.max(Math.max(0, windy) / catchRate / perCatch.windy, Math.max(0, rainy) / catchRate / perCatch.rainy);
}

export interface Bag {
  gruyere: number;
  windyCheese: number;
  rainyCheese: number;
  dragonvine: number;
  windyPotion: number;
  rainyPotion: number;
  arcanevine: number;
  shadowvine: number;
  scales: number;
}

export const EMPTY_BAG: Bag = {
  gruyere: 0,
  windyCheese: 0,
  rainyCheese: 0,
  dragonvine: 0,
  windyPotion: 0,
  rainyPotion: 0,
  arcanevine: 0,
  shadowvine: 0,
  scales: 0,
};

export interface PlanInput {
  wind: Record<Level, Step>;
  rain: Record<Level, Step>;
  storm: Record<Level, Step>;
  /** Catch rate with Glowing Gruyere. */
  gruyereCatchRate: number;
  /** Dragon Scales wanted in total. */
  targetScales: number;
  /** Intensity (share of 100%) to light the Fire Bowl at, or null not to. */
  fuelAt: number | null;
  magicEssence: boolean;
  superBrie: boolean;
  bag: Bag;
  loot: LootRates;
}

export interface Need {
  needed: number;
  /** What's still to farm or make after the bag. */
  short: number;
}

/** A phase where the setup loses intensity, so the element never climbs past it. */
export interface Stall {
  element: 'wind' | 'rain' | 'storm';
  level: Exclude<Level, 'max'>;
}

export interface Plan {
  /** The bag already holds the Dragon Scales wanted: no hunts, nothing to get. */
  complete: boolean;
  /** Phases that stop the route. When there are any, totalHunts is Infinity. */
  stalls: Stall[];
  /** The side used to bring the elements together; the other side is taken to 100% first. */
  stronger: 'arcane' | 'shadow';
  potionHunts: number;
  arcanevineHunts: number;
  shadowvineHunts: number;
  equaliseHunts: number;
  /** Where wind and rain meet. */
  equalisedAt: number;
  stormClimbHunts: number;
  scaleHunts: number;
  totalHunts: number;
  fuel: number;
  needs: {
    gruyere: Need;
    windyPotion: Need;
    rainyPotion: Need;
    windyCheese: Need;
    rainyCheese: Need;
    arcanevine: Need;
    shadowvine: Need;
    dragonvine: Need;
    scales: Need;
  };
}

const need = (needed: number, have: number): Need => ({ needed, short: Math.max(0, needed - have) });

const NOTHING: Need = { needed: 0, short: 0 };

/** The plan when the bag already meets the goal. */
function completePlan(input: PlanInput): Plan {
  return {
    complete: true,
    stalls: [],
    stronger: input.wind.high.gain >= input.rain.high.gain ? 'arcane' : 'shadow',
    potionHunts: 0,
    arcanevineHunts: 0,
    shadowvineHunts: 0,
    equaliseHunts: 0,
    equalisedAt: 0,
    stormClimbHunts: 0,
    scaleHunts: 0,
    totalHunts: 0,
    fuel: 0,
    needs: {
      gruyere: NOTHING,
      windyPotion: NOTHING,
      rainyPotion: NOTHING,
      windyCheese: NOTHING,
      rainyCheese: NOTHING,
      arcanevine: NOTHING,
      shadowvine: NOTHING,
      dragonvine: NOTHING,
      scales: NOTHING,
    },
  };
}

export function plan(input: PlanInput): Plan {
  if (input.bag.scales >= Math.max(0, input.targetScales)) return completePlan(input);
  const preferred = input.wind.high.gain >= input.rain.high.gain ? 'arcane' : 'shadow';
  const first = route(input, preferred);
  if (first.stalls.length === 0) return first;
  // The side taken to 100% may be the one that can't get there; try it the other way round.
  const other = route(input, preferred === 'arcane' ? 'shadow' : 'arcane');
  return other.stalls.length < first.stalls.length ? other : first;
}

/**
 * The route with `stronger` doing the equalising. Where the stronger side starts equalising depends on how many vines
 * it farmed first, which depends on how much Dragonvine the climb from the meeting point takes, so this looks for the
 * highest starting level the route's own vine runs actually leave. A start of 0% always qualifies.
 */
function route(input: PlanInput, stronger: 'arcane' | 'shadow'): Plan {
  const from = (start: number) => routeFrom(input, stronger, start);
  // A start fits when the route really leaves the stronger side at least that high.
  const fits = (result: RouteFrom, start: number) => result.leftover >= start - 1e-12;
  let best = from(0);
  let low = 0;
  let high = best.leftover;
  const atHigh = from(high);
  if (fits(atHigh, high)) return atHigh.plan;
  // Vines come in whole crafts, so the leftover jumps; settle for the highest start it doesn't fall short of.
  for (let i = 0; i < 50 && high - low > 1e-9; i++) {
    const mid = (low + high) / 2;
    const result = from(mid);
    if (fits(result, mid)) {
      low = mid;
      best = result;
    } else {
      high = mid;
    }
  }
  return best.plan;
}

interface RouteFrom {
  plan: Plan;
  /** Where the stronger side really is once the other side's run ends. */
  leftover: number;
}

/** The route with the stronger side starting to equalise from `start`. */
function routeFrom(input: PlanInput, stronger: 'arcane' | 'shadow', start: number): RouteFrom {
  const { bag } = input;
  const strongSteps = stronger === 'arcane' ? input.wind : input.rain;

  const meet = equalise(strongSteps, start);
  const climb = climbStorm(meet.intensity, input.storm, input.fuelAt, input.loot.scales);
  const scalesNeeded = Math.max(0, input.targetScales);
  const scalesLeft = Math.max(0, scalesNeeded - climb.scales - bag.scales);
  const fuelLitAtMax = input.fuelAt !== null && input.fuelAt <= 1;
  const atMax = farmScales(scalesLeft, input.storm, fuelLitAtMax, input.loot.scales);

  const dragonvine = need(climb.hunts + atMax.hunts, bag.dragonvine);
  const vines = vinesFor(dragonvine.short, input.magicEssence);
  const arcanevine = need(vines, bag.arcanevine);
  const shadowvine = need(vines, bag.shadowvine);

  // The stronger side's vines come first; the other side's run ends at 100%, ready to equalise.
  const arcaneRun = farmVines(arcanevine.short, input.wind, input.loot.vines.arcane, stronger === 'shadow');
  const shadowRun = farmVines(shadowvine.short, input.rain, input.loot.vines.shadow, stronger === 'arcane');

  const windyCheese = need(arcaneRun.hunts + (stronger === 'arcane' ? meet.hunts : 0), bag.windyCheese);
  const rainyCheese = need(shadowRun.hunts + (stronger === 'shadow' ? meet.hunts : 0), bag.rainyCheese);
  const windyPotion = need(potionsFor(windyCheese.short, input.superBrie), bag.windyPotion);
  const rainyPotion = need(potionsFor(rainyCheese.short, input.superBrie), bag.rainyPotion);
  const potions = potionHunts(windyPotion.short, rainyPotion.short, input.gruyereCatchRate, input.loot.potions);
  const gruyere = need(potions, bag.gruyere);

  const stalls: Stall[] = [];
  const strongRun = stronger === 'arcane' ? arcaneRun : shadowRun;
  const toMax =
    stronger === 'arcane' ? { run: shadowRun, element: 'rain' as const } : { run: arcaneRun, element: 'wind' as const };
  // The stronger side fades while the other side climbs to 100%.
  const leftover = Math.max(0, strongRun.intensity - toMax.run.idleLost);
  if (!toMax.run.reachedMax) stalls.push({ element: toMax.element, level: toMax.run.stalledAt ?? 'low' });
  if (climb.stalledAt) stalls.push({ element: 'storm', level: climb.stalledAt });

  const totalHunts =
    stalls.length > 0 ? Infinity : potions + arcaneRun.hunts + shadowRun.hunts + meet.hunts + climb.hunts + atMax.hunts;

  const result: Plan = {
    complete: false,
    stalls,
    stronger,
    potionHunts: potions,
    arcanevineHunts: arcaneRun.hunts,
    shadowvineHunts: shadowRun.hunts,
    equaliseHunts: meet.hunts,
    equalisedAt: meet.intensity,
    stormClimbHunts: climb.hunts,
    scaleHunts: atMax.hunts,
    totalHunts,
    fuel: climb.fuel + atMax.fuel,
    needs: {
      gruyere,
      windyPotion,
      rainyPotion,
      windyCheese,
      rainyCheese,
      arcanevine,
      shadowvine,
      dragonvine,
      scales: need(scalesNeeded, bag.scales),
    },
  };
  return { plan: result, leftover };
}

/**
 * The route's hunts as the steps table shows them: each step in whole hunts, added up. Rounding the raw total
 * instead came out a few hunts under the rows.
 */
export function routeHunts(plan: Plan): number {
  if (!Number.isFinite(plan.totalHunts)) return plan.totalHunts;
  return [
    plan.potionHunts,
    plan.arcanevineHunts,
    plan.shadowvineHunts,
    plan.equaliseHunts,
    plan.stormClimbHunts,
    plan.scaleHunts,
  ].reduce((sum, value) => sum + Math.ceil(value - 1e-9), 0);
}
