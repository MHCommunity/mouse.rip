/**
 * Best Setup: every weapon and base a hunter owns, ranked against a location's mice.
 *
 * Every weapon and base pair is tried with the chosen charm (or none). Trying every charm too would be millions
 * of setups, so large searches try them on a shortlist. Any one pair can be compared in full.
 */

import type { Catalog, Population } from './data.ts';
import { attractionRate, findPopulation, mouseCatch, trapStats, type Setup, type Trap } from './engine.ts';
import { shownPercent } from './percent.ts';
import { GOLEM_GUARDIAN, ISLE_IDOL } from './special.ts';
import { resolveStage } from './stages.ts';

export type Goal =
  | { kind: 'catchRate' }
  | { kind: 'catches' }
  | { kind: 'points' }
  | { kind: 'gold' }
  | { kind: 'mouse'; mouse: string };

export interface Candidates {
  weapons: string[];
  bases: string[];
  /** Charms to try on the strongest pairs; empty to keep the setup's own charm. */
  charms: string[];
  /** Break displayed ties in favor of gear the hunter already owns. */
  preferred?: { weapons: ReadonlySet<string>; bases: ReadonlySet<string> };
}

export interface RankedSetup {
  weapon: string;
  base: string;
  /** '' for no charm. */
  charm: string;
  trap: Trap;
  /** Encounters per 100 hunts. */
  attraction: number;
  /** Catches per 100 hunts of everything the setup attracts. */
  catches: number;
  /** Share of attracted mice caught, 0–1. */
  catchRate: number;
  /** Average points and gold a hunt earns from its catches. */
  points: number;
  gold: number;
  /** The catch rate against the mouse it does worst against, 0–1: how much the setup has to spare. */
  weakest: number;
  /** For a target mouse: its catches per 100 hunts and catch rate. */
  target?: { attraction: number; catches: number; catchRate: number };
}

// Keep about the same work as the original 50-pair search over the full charm catalogue.
// A smaller collection can afford every combination, even well beyond 50 pairs.
export function charmTrialCount({ weapons, bases, charms }: Candidates) {
  if (!charms.length) return 0;
  return Math.min(weapons.length * bases.length, Math.max(50, Math.floor(20000 / charms.length)));
}

/** The figure a goal ranks setups on. */
export function score(result: RankedSetup, goal: Goal): number {
  if (goal.kind === 'catchRate') return result.catchRate * 100;
  if (goal.kind === 'mouse') return result.target?.catches ?? 0;
  if (goal.kind === 'points') return result.points;
  if (goal.kind === 'gold') return result.gold;
  return result.catches;
}

/**
 * How far a table of mice can be from 100% through rounding alone. Its rates are whole hundredths, and across the
 * data the totals run from 99.95 to 100.07.
 */
const TABLE_ROUNDING = 0.075;

/**
 * A setup's score as the results print it: a tenth of a catch, a hundredth for one mouse, or whole points and gold.
 * The results print this number, so two rows are level exactly when they show the same figure. Catches round the
 * way percent() does: 99.96 is 99.9, not level with 100.
 *
 * Setups are ranked on this, not the full figure. Past what's shown, the differences are rounding in the attraction
 * data (a charm's own table of mice can sum to 100.01%), and ranking on them put those charms above the same trap
 * without one. For the same reason a setup whose attraction is within that rounding of 100 counts as attracting a
 * mouse on every hunt: its catches are then its catch rate, and 99.99 from a table that stops a hundredth short
 * isn't shown as 99.9 beside a charm whose table reaches 100.
 */
export function shownScore(result: RankedSetup, goal: Goal): number {
  const value = score(result, goal);
  if (goal.kind === 'points' || goal.kind === 'gold') return Math.round(value);
  if (goal.kind === 'catches' && Math.abs(result.attraction - 100) <= TABLE_ROUNDING) {
    return shownPercent(result.catchRate * 100, 1);
  }
  return shownPercent(value, goal.kind === 'mouse' ? 2 : 1);
}

/** How many of the results, from the top, share the best score. */
export function tiedForBest(results: RankedSetup[], goal: Goal): number {
  if (results.length === 0) return 0;
  const best = shownScore(results[0], goal);
  const next = results.findIndex((result) => shownScore(result, goal) !== best);
  return next === -1 ? results.length : next;
}

/** Each result's place in the list, shared by setups that tie on the shown score: 1, 1, 1, 4. */
export function sharedRanks(results: RankedSetup[], goal: Goal): number[] {
  const ranks: number[] = [];
  results.forEach((result, index) => {
    const same = index > 0 && shownScore(result, goal) === shownScore(results[index - 1], goal);
    ranks.push(same ? ranks[index - 1] : index + 1);
  });
  return ranks;
}

function evaluate(setup: Setup, catalog: Catalog, population: Population, goal: Goal): RankedSetup | undefined {
  const trap = trapStats(setup, catalog);
  if (!trap) return undefined;
  const rate = attractionRate(setup.cheese, trap.attraction);
  let attracted = 0;
  let caught = 0;
  let points = 0;
  let gold = 0;
  let weakest = 1;
  let target: RankedSetup['target'];
  for (const mouse of population.mice) {
    const { catchRate } = mouseCatch(setup, catalog, trap, mouse.type);
    const attraction = mouse.rate * rate;
    attracted += attraction;
    caught += attraction * catchRate;
    // Attraction is a percent, so this is catches per hunt.
    const perHunt = (attraction * catchRate) / 100;
    const stats = catalog.mice.get(mouse.type);
    points += perHunt * (stats?.points ?? 0);
    gold += perHunt * (stats?.gold ?? 0);
    if (attraction > 0) weakest = Math.min(weakest, catchRate);
    if (goal.kind === 'mouse' && mouse.type === goal.mouse)
      target = { attraction, catches: attraction * catchRate, catchRate };
  }
  return {
    weapon: setup.weapon,
    base: setup.base,
    charm: setup.charm,
    trap,
    attraction: attracted,
    catches: caught,
    catchRate: attracted > 0 ? caught / attracted : 0,
    points,
    gold,
    weakest,
    target,
  };
}

function byGoal(setup: Setup, goal: Goal, preferred?: Candidates['preferred']) {
  const owned = (row: RankedSetup) =>
    preferred ? Number(preferred.weapons.has(row.weapon)) + Number(preferred.bases.has(row.base)) : 0;
  const tenths = (value: number) => Math.round(value * 10);
  return (a: RankedSetup, b: RankedSetup) =>
    shownScore(b, goal) - shownScore(a, goal) ||
    // A tiny positive score can display as zero. A genuinely impossible setup must never win that tie.
    Number(score(b, goal) > 0) - Number(score(a, goal) > 0) ||
    // Level on what's shown. The hunter's own charm (or none) comes before one the search added,
    Number(a.charm !== setup.charm) - Number(b.charm !== setup.charm) ||
    owned(b) - owned(a) ||
    // then, aiming for one mouse, whichever catches more of everything else,
    (goal.kind === 'mouse' ? tenths(b.catches) - tenths(a.catches) : 0) ||
    // then the one with more to spare: its hardest mouse, its luck, its power.
    b.weakest - a.weakest ||
    b.trap.luck - a.trap.luck ||
    b.trap.power - a.trap.power;
}

/** One pair, including ties and downgrades that the main ranking intentionally omits. */
export function compareCharms(setup: Setup, catalog: Catalog, charms: string[], goal: Goal) {
  const stage = resolveStage(catalog, setup.location, setup.stage, setup.base);
  const rows: RankedSetup[] = [];
  for (const charm of new Set(['', setup.charm, ...charms])) {
    if (charm && !catalog.charms.has(charm)) continue;
    const next = { ...setup, stage, charm };
    const population = findPopulation(next, catalog);
    const row = population && evaluate(next, catalog, population, goal);
    if (row) rows.push(row);
  }
  return rows.sort(byGoal(setup, goal));
}

/** The best setups for a location, stage and cheese, best first. */
export function bestSetups(
  setup: Setup,
  catalog: Catalog,
  candidates: Candidates,
  goal: Goal,
  limit: number | 'perType' = 100,
): RankedSetup[] {
  const search = searchSetups(setup, catalog, candidates, goal, limit);
  for (;;) {
    const step = search.next();
    if (step.done) return step.value;
  }
}

/** How long the search may hold the page before it lets the browser paint and take input. */
const SLICE_MS = 12;

/**
 * The same search in short turns, for a page: trying every weapon with every base takes about half a second on a
 * phone, which is long enough to freeze scrolling and typing. Rejects with the signal's reason when aborted.
 */
export async function bestSetupsInTurns(
  setup: Setup,
  catalog: Catalog,
  candidates: Candidates,
  goal: Goal,
  limit: number | 'perType',
  signal: AbortSignal,
): Promise<RankedSetup[]> {
  const search = searchSetups(setup, catalog, candidates, goal, limit);
  for (;;) {
    const until = performance.now() + SLICE_MS;
    do {
      const step = search.next();
      if (step.done) return step.value;
    } while (performance.now() < until);
    await new Promise((resolve) => setTimeout(resolve));
    signal.throwIfAborted();
  }
}

/** The search itself, pausing after each weapon and each charm shortlist entry. */
function* searchSetups(
  setup: Setup,
  catalog: Catalog,
  candidates: Candidates,
  goal: Goal,
  limit: number | 'perType',
): Generator<void, RankedSetup[]> {
  // The population can depend on the charm, and on Iceberg on the base too (its Magnet and Hearthstone stages).
  const populations = new Map<string, Population | undefined>();
  const resolve = (base: string, charm: string) => {
    const stage = resolveStage(catalog, setup.location, setup.stage, base);
    const key = `${stage}|${charm}`;
    if (!populations.has(key)) populations.set(key, findPopulation({ ...setup, stage, charm }, catalog));
    return { stage, population: populations.get(key) };
  };

  const rank = byGoal(setup, goal, candidates.preferred);
  const results = new Map<string, RankedSetup>();
  const winners = new Map<string, RankedSetup>();
  const record = (result: RankedSetup) => {
    if (limit === 'perType') {
      const type = result.trap.powerType;
      const previous = winners.get(type);
      if (!previous || rank(result, previous) < 0) winners.set(type, result);
      if (!candidates.charms.length || result.charm !== setup.charm) return;
    }
    results.set(`${result.weapon}|${result.base}|${result.charm}`, result);
  };
  const tryOne = (weapon: string, base: string, charm: string) => {
    const { stage, population } = resolve(base, charm);
    if (!population) return undefined;
    return evaluate({ ...setup, weapon, base, charm, stage }, catalog, population, goal);
  };

  for (const weapon of candidates.weapons) {
    for (const base of candidates.bases) {
      const result = tryOne(weapon, base, setup.charm);
      if (result) record(result);
    }
    yield;
  }
  if (candidates.charms.length > 0) {
    const count = charmTrialCount(candidates);
    const pairs = [...results.values()].sort(rank);
    // Reserve a spot for each type so one strong weapon can't take the entire charm shortlist.
    const strongest =
      limit === 'perType'
        ? [...new Set([...winners.values(), ...pairs.slice(0, count)])].slice(0, count)
        : pairs.slice(0, count);
    for (const pair of strongest) {
      // Each trap is listed once more at most, with the charm that does most for it. A charm earns that place by
      // showing a better number than the same trap without it.
      let best: RankedSetup | undefined;
      for (const charm of candidates.charms) {
        if (charm === setup.charm) continue;
        const result = tryOne(pair.weapon, pair.base, charm);
        if (!result) continue;
        if (limit === 'perType') {
          // A charm may change the effective type. Compare it with that type's winner.
          record(result);
          continue;
        }
        if (score(result, goal) <= 0 || (score(pair, goal) > 0 && shownScore(result, goal) <= shownScore(pair, goal)))
          continue;
        if (!best || rank(result, best) < 0) best = result;
      }
      if (best) record(best);
      yield;
    }
  }

  // Keep zeroes as trial pairs until after the charm search. A charm can make a mouse catchable.
  const ranked = [...(limit === 'perType' ? winners : results).values()]
    .filter((result) => score(result, goal) > 0)
    .sort(rank);
  return limit === 'perType' ? ranked : ranked.slice(0, limit);
}

/** One winner per effective power type, including types outside the first page of results. */
export function bestInSlot(setup: Setup, catalog: Catalog, goal: Goal, candidates?: Candidates) {
  return bestSetups(setup, catalog, candidates ?? everyTrap(catalog), goal, 'perType');
}

/** bestInSlot in short turns, for a page (see bestSetupsInTurns). Rejects when the signal aborts. */
export function bestInSlotInTurns(setup: Setup, catalog: Catalog, goal: Goal, signal: AbortSignal) {
  return bestSetupsInTurns(setup, catalog, everyTrap(catalog), goal, 'perType', signal);
}

/**
 * Count the winners so the page can reserve space while bestInSlot searches every trap.
 *
 * A power type has a winner if any trap of that type can catch a mouse. Testing one weapon per type
 * against one base is enough, except that two traps keep their own type under a power-type charm.
 * The sample always includes both when available.
 */
export function powerTypeCount(setup: Setup, catalog: Catalog, goal: Goal): number {
  const sample = new Map<string, string>();
  for (const weapon of catalog.weapons.values()) {
    if (!sample.has(weapon.powerType)) sample.set(weapon.powerType, weapon.type);
  }
  const weapons = [...new Set([...sample.values(), GOLEM_GUARDIAN, ISLE_IDOL])].filter((type) =>
    catalog.weapons.has(type),
  );
  const base = catalog.bases.has(setup.base) ? setup.base : catalog.bases.keys().next().value;
  if (!base) return 0;
  return bestSetups(setup, catalog, { weapons, bases: [base], charms: [] }, goal, 'perType').length;
}

/** Every weapon and base in the game, with no charms tried. */
export function everyTrap(catalog: Catalog): Candidates {
  return { weapons: [...catalog.weapons.keys()], bases: [...catalog.bases.keys()], charms: [] };
}
