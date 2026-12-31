/**
 * Plans a treasure map: which setups (location, stage, cheese, and a charm where a mouse needs one) attract the
 * most of its mice.
 *
 * Ported from the Plan tab in MouseHunt Improved's better-maps module, working from the
 * compact attraction table that scripts/update-data.js writes to map-planner.json.
 */

import { plainName } from '@/lib/normalize-search-text';
import { locationImageUrl } from '@/lib/image-urls';
import { EVENT_AREAS, LOCATION_ALIASES, eventAreaImageUrl, preferOpen } from '@/lib/event-locations';
import type { Catalog } from '@/lib/catch-rate/data';
import { attractionRate, estimate, type Estimate } from '@/lib/catch-rate/engine';
import { percent } from '@/lib/catch-rate/percent';
import { catchAdvice } from '@/lib/catch-rate/objective';
import { setupAt, type HunterTrap } from '@/lib/hunter-trap';

export { LOCATION_ALIASES, plainName };

/**
 * map-planner.json: name tables, and per mouse id, rows of [location, stage, cheese, rate, hunts, charm?]. `hunts` is
 * null when the source doesn't say how many hunts the rate comes from.
 */
export interface PlannerData {
  locations: string[];
  stages: string[];
  cheeses: string[];
  /** Cheese game types in the same order, for the base chance of attracting anything. */
  cheeseTypes: string[];
  charms: string[];
  mice: Record<string, [number, number, number, number, number | null, number?][]>;
}

export interface PlanMouse {
  id: number;
  name: string;
  type: string;
}

export interface Place {
  /** The site's location page, or the event area's page, when it has one. */
  href?: string;
  image?: string;
  /** An event area or one that isn't open any more: only used when a mouse has nowhere else. */
  event?: boolean;
}

export interface Row {
  location: string;
  stage: string;
  cheese: string;
  charm: string;
  /** Percent of hunts attracting this mouse, including failed attractions in the denominator. */
  rate: number;
  /** Hunts the rate comes from; null when unknown. */
  hunts: number | null;
  /** The hunter's catch rate for the mouse here, 0–1, when the plan has their trap and the data to work it out. */
  catchRate?: number;
}

export interface SetupMouse {
  mouse: PlanMouse;
  /** Attraction rate, percent. */
  rate: number;
  hunts: number | null;
  /** The only location this mouse can be planned at. */
  onlyHere: boolean;
  /** As on Row. */
  catchRate?: number;
}

/** The hunter's catch rate for a mouse at a row's setup, 0–1, or undefined when it can't be worked out. */
export type CatchRateFor = (
  mouse: PlanMouse,
  row: Row,
) => { rate: number; catchRate: number; hunts: number | null; advice?: string } | undefined;

/** Percent of hunts that catch the mouse: its attraction rate, times the catch rate when that's known. */
export function catchesPerHunt(entry: { rate: number; catchRate?: number }): number {
  return entry.rate * (entry.catchRate ?? 1);
}

export interface Setup {
  key: string;
  location: string;
  stage: string;
  cheese: string;
  /** The charm used for this observation, or '' for a plain setup. */
  charm: string;
  mice: SetupMouse[];
  /**
   * Sum of the listed mice's rates: the chance one hunt attracts any of them, or with the hunter's catch rates the
   * chance it catches one.
   */
  raw: number;
  /** The same with each mouse capped, so one easy mouse doesn't carry a setup. */
  capped: number;
  /** Expected hunts to attract each mouse once, or with catch rates to catch each once. Infinity if one can't be. */
  hunts: number;
  /** Other stages or cheeses at the same location that attract the same mice. */
  alternatives: Setup[];
}

export interface Plan {
  setups: Setup[];
  /** Mice that some setup attracts every hunt. */
  guaranteed: (Row & { mouse: PlanMouse })[];
  /** Rare or poorly supported observations that cannot be ranked reliably. */
  hard: (Row & { mouse: PlanMouse })[];
  blocked: { mouse: PlanMouse; advice: string }[];
  noData: PlanMouse[];
  /** Each planned mouse's usable setups, best first. */
  rowsByMouse: Map<number, Row[]>;
  /** Whether rates, scores, and hunts count the hunter's catch rates. */
  weighted: boolean;
}

export type SortKey = 'best' | 'mice' | 'hunts';

/** A setup only counts for a mouse at or above this rate. */
export const RATE_FLOOR = 5;
/** A mouse adds at most this much to a setup's "best overall" score. */
export const RATE_CAP = 33;
/** At or above this anywhere, a mouse is a guaranteed attraction rather than something to plan around. */
export const GUARANTEED_RATE = 99;
/** MHCT setups with fewer hunts are only used when a mouse has nothing better sampled. */
export const MIN_HUNTS = 250;
/** A sample known to be small. An unknown sample size isn't one: those rates come from a source without counts. */
export const fewHunts = (hunts: number | null) => hunts !== null && hunts > 0 && hunts < MIN_HUNTS;

/** Each location the planner can suggest, resolved to its page. Anything outside the regions list is an event area. */
export function plannerPlaces(
  names: string[],
  regions: { locations: { id: string; name: string }[] }[],
): Record<string, Place> {
  const pages = new Map(regions.flatMap((region) => region.locations.map((l) => [l.name, l.id] as const)));
  const places: Record<string, Place> = {};
  for (const name of names) {
    const id = pages.get(LOCATION_ALIASES[name] ?? name);
    const area = id ? undefined : EVENT_AREAS.find((entry) => entry.name === name || entry.miceRegion === name);
    places[name] = id
      ? { href: `/locations/${id}`, image: locationImageUrl(id) }
      : area
        ? { href: `/locations/${area.id}`, image: eventAreaImageUrl(area.environmentId), event: true }
        : { event: true };
  }
  return places;
}

export function rowsForMouse(data: PlannerData, id: number): Row[] {
  return (data.mice[id] ?? []).map(([location, stage, cheese, rate, hunts, charm]) => ({
    location: data.locations[location],
    stage: data.stages[stage] ?? '',
    cheese: data.cheeses[cheese],
    charm: charm === undefined ? '' : (data.charms[charm] ?? ''),
    rate: (rate / 100) * attractionRate(data.cheeseTypes[cheese], 0),
    hunts,
  }));
}

/**
 * Expected hunts to attract every mouse in a setup at least once, ignoring catch rate.
 *
 * A hunt attracts at most one mouse, mouse i with chance p_i, so this is the coupon collector's problem with
 * unequal odds (and some hunts attracting none of them). Spreading the hunts out as a Poisson process makes
 * each mouse arrive independently without changing the expected count, which gives
 * E[T] = ∫₀^∞ (1 − ∏(1 − e^(−p_i·t))) dt, worked out here with Simpson's rule.
 */
export function expectedHuntsToClear(rates: number[]): number {
  if (rates.length === 0) return 0;
  if (rates.some((rate) => !(rate > 0))) return Infinity;
  // For one or two mice the exact wait is cheaper. For two, subtract the shared wait for the first arrival.
  if (rates.length === 1) return 1 / rates[0];
  if (rates.length === 2) return 1 / rates[0] + 1 / rates[1] - 1 / (rates[0] + rates[1]);
  const unseen = (t: number) => 1 - rates.reduce((all, rate) => all * (1 - Math.exp(-rate * t)), 1);
  // Past here every mouse has almost surely turned up: the integrand is below n·e^(−p_min·t) < 1e-6.
  const end = Math.log(rates.length * 1e6) / Math.min(...rates);
  const steps = 2 * Math.ceil(end / 0.5);
  const h = end / steps;
  let sum = unseen(0) + unseen(end);
  for (let i = 1; i < steps; i++) sum += (i % 2 === 1 ? 4 : 2) * unseen(i * h);
  return (sum * h) / 3;
}

/**
 * Groups the map's mice by the setups that attract them. With `catchRateFor`, each mouse counts by the chance a hunt
 * catches it rather than attracts it, so a setup's score and hunts reflect the hunter's trap.
 */
export function buildPlan(mice: PlanMouse[], data: PlannerData, catchRateFor?: CatchRateFor): Plan {
  const setups = new Map<string, Setup>();
  const guaranteed: Plan['guaranteed'] = [];
  const hard: Plan['hard'] = [];
  const blocked: Plan['blocked'] = [];
  const noData: PlanMouse[] = [];
  const rowsByMouse = new Map<number, Row[]>();
  const locationCount = new Map<number, number>();

  for (const mouse of mice) {
    const all = rowsForMouse(data, mouse.id);
    // An event that isn't running only counts for a mouse with nowhere else to go.
    const rows = preferOpen(all, (row) => row.location);
    if (rows.length === 0) {
      noData.push(mouse);
      continue;
    }

    // Apply the bait and bonus before testing the cutoff. An equipped trap can bring a mouse over it.
    let advice: string | undefined;
    const rated = catchRateFor
      ? rows.flatMap((row) => {
          const rates = catchRateFor(mouse, row);
          if (!rates) return [];
          // Exclude impossible catches before the attraction and sample cutoffs. A rarer spot may work.
          if (catchesPerHunt(rates) <= 0) {
            advice ??= rates.advice ?? 'Try another weapon or charm.';
            return [];
          }
          return [{ ...row, ...rates }];
        })
      : rows;
    if (!rated.length) {
      if (advice) blocked.push({ mouse, advice });
      else noData.push(mouse);
      continue;
    }
    // A single sighting should not beat a well sampled spot, even if that spot is rare.
    const measured = rated.filter((row) => (row.hunts ?? 0) >= MIN_HUNTS);
    const supported = measured.length ? measured : rated;
    const viable = supported.filter((row) => row.rate >= RATE_FLOOR && (measured.length || row.rate < GUARANTEED_RATE));
    const pool = viable.length ? viable : supported;
    const plain = pool.filter((row) => !row.charm);
    const usable = (plain.length ? plain : pool).sort(
      (a, b) => catchesPerHunt(b) - catchesPerHunt(a) || b.rate - a.rate || (b.hunts ?? 0) - (a.hunts ?? 0),
    );
    const best = usable[0];
    if (!viable.length) {
      hard.push({ mouse, ...best });
      continue;
    }
    if (!catchRateFor && best.rate >= GUARANTEED_RATE) {
      guaranteed.push({ mouse, ...best });
      continue;
    }
    rowsByMouse.set(mouse.id, usable);
    locationCount.set(mouse.id, new Set(usable.map((row) => row.location)).size);

    for (const row of usable) {
      // Mice observed with different charms may belong to different populations.
      const key = `${row.location}|${row.stage}|${row.cheese}|${row.charm}`;
      let setup = setups.get(key);
      if (!setup) {
        setup = {
          key,
          location: row.location,
          stage: row.stage,
          cheese: row.cheese,
          charm: row.charm,
          mice: [],
          raw: 0,
          capped: 0,
          hunts: 0,
          alternatives: [],
        };
        setups.set(key, setup);
      }
      setup.mice.push({
        mouse,
        rate: row.rate,
        hunts: row.hunts,
        onlyHere: false,
        ...(row.catchRate !== undefined && { catchRate: row.catchRate }),
      });
    }
  }

  for (const setup of setups.values()) {
    setup.mice.sort((a, b) => catchesPerHunt(b) - catchesPerHunt(a) || b.rate - a.rate);
    for (const entry of setup.mice) {
      entry.onlyHere = locationCount.get(entry.mouse.id) === 1;
      const rate = catchesPerHunt(entry);
      setup.raw += rate;
      setup.capped += Math.min(rate, RATE_CAP);
    }
    setup.hunts = expectedHuntsToClear(setup.mice.map((entry) => catchesPerHunt(entry) / 100));
  }

  return {
    setups: [...setups.values()],
    guaranteed,
    hard,
    blocked,
    noData,
    rowsByMouse,
    weighted: Boolean(catchRateFor),
  };
}

/** The catch rate estimator's ids for the planner's location, cheese, and charm names. */
export interface EstimatorIds {
  locations: Record<string, string>;
  cheeses: Record<string, string>;
  charms: Record<string, string>;
  /** "Location|Stage" for a stage the estimator splits by base: the stage it picks and the base to arm. */
  stages: Record<string, { stage: string; base: string }>;
}

/**
 * The hunter's catch rate at each planner row, with their trap and any charm the row needs. Undefined for a row
 * whose location, cheese, or charm the catch rate data doesn't know.
 */
export function plannerCatchRates(catalog: Catalog, ids: EstimatorIds, trap: HunterTrap): CatchRateFor {
  const estimates = new Map<string, Estimate | undefined>();
  return (mouse, row) => {
    const key = [row.location, row.stage, row.cheese, row.charm].join('|');
    if (!estimates.has(key)) {
      const location = ids.locations[row.location];
      const cheese = ids.cheeses[row.cheese];
      const charm = row.charm ? ids.charms[row.charm] : '';
      const split = ids.stages[row.location + '|' + row.stage];
      if (!location || !cheese || charm === undefined || (split && trap.base !== split.base)) return;
      estimates.set(key, estimate(setupAt(trap, { location, stage: row.stage || '-', cheese, charm }), catalog));
    }
    const result = estimates.get(key);
    const found = result?.mice.find((entry) => entry.type === mouse.type);
    if (!result || !found) return;
    return {
      rate: found.attraction,
      catchRate: found.catchRate,
      hunts: result.population.sample || null,
      advice:
        found.catchRate === 0
          ? catchAdvice(catalog, mouse.type, setupAt(trap, result.population), result.trap.powerType)
          : undefined,
    };
  };
}

/** Best first by the chosen sort, with same-location variants that attract the same mice folded into one. */
export function rankSetups(setups: Setup[], sort: SortKey): Setup[] {
  // Infinity - Infinity is NaN, which would leave the sort undefined.
  const fewer = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);
  const comparators: Record<SortKey, (a: Setup, b: Setup) => number> = {
    best: (a, b) => b.capped - a.capped || b.mice.length - a.mice.length,
    mice: (a, b) => b.mice.length - a.mice.length || fewer(a.hunts, b.hunts),
    hunts: (a, b) => fewer(a.hunts, b.hunts) || b.mice.length - a.mice.length,
  };
  const sorted = [...setups].sort(comparators[sort]);

  const seen = new Map<string, Setup>();
  const ranked: Setup[] = [];
  for (const setup of sorted) {
    const key = `${setup.location}|${setup.mice
      .map((entry) => entry.mouse.id)
      .sort((a, b) => a - b)
      .join(',')}`;
    const primary = seen.get(key);
    if (primary) {
      primary.alternatives.push(setup);
      continue;
    }
    const copy = { ...setup, alternatives: [] };
    seen.set(key, copy);
    ranked.push(copy);
  }
  return ranked;
}

/** Shared links use IDs. The calculator API also accepts game types, page slugs and names. */
export function linkedMouseNames(values: string[], mice: PlanMouse[]): string[] {
  if (!values.length) return [];
  const names = new Map<string, string>();
  for (const mouse of mice) {
    names.set(String(mouse.id), mouse.name);
    names.set(mouse.type, mouse.name);
  }
  // Leave names for parseMice and keep unrecognized entries visible for correction.
  return values.map((value) => names.get(value.toLowerCase().replaceAll('-', '_')) ?? value);
}

/** Lowercase, plain apostrophes, no punctuation or trailing "mouse", so pasted names match loosely. */
export function normalizeMouseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ mouse$/, '');
}

/** As in site search, punctuation and spaces can be left out of a pasted game name. */
export function mouseNameKey(name: string): string {
  return normalizeMouseName(name).replaceAll(/[ ']/g, '');
}

/** Reuse the full and abbreviated names while a hunter edits the same map. */
export function indexMouseNames<T extends PlanMouse & { abbreviated_name?: string }>(mice: T[]) {
  const byName = new Map<string, T>();
  for (const mouse of mice) {
    byName.set(mouseNameKey(mouse.name), mouse);
    if (mouse.abbreviated_name) byName.set(mouseNameKey(mouse.abbreviated_name), mouse);
  }
  return byName;
}

/**
 * Pick the mice out of pasted text: one name per line, or separated by commas or semicolons.
 * Bullets and numbering are ignored. Returns the matched mice in order and the lines that matched nothing.
 */
export function parseMice<T extends PlanMouse & { abbreviated_name?: string }>(
  text: string,
  mice: T[] | ReadonlyMap<string, T>,
  /** Keys (see mouseNameKey) of lines to skip without calling them unrecognized, such as mapHeadings(). */
  skip?: ReadonlySet<string>,
): { matched: T[]; unmatched: string[] } {
  const byName = Array.isArray(mice) ? indexMouseNames(mice) : mice;
  const matched: T[] = [];
  const unmatched: string[] = [];
  const seen = new Set<number>();
  let caught = false;
  for (const part of text.split(/[\r\n,;\t]+/)) {
    const cleaned = plainName(part);
    if (!cleaned) continue;
    const key = mouseNameKey(cleaned);
    if (/^(?:un)?caughtmice\d*$/.test(key)) {
      caught = key.startsWith('caught');
      continue;
    }
    if (caught) continue;
    const mouse = byName.get(key);
    // A whole map copied from the game also has location headings and counts between the names.
    if (!mouse && (skip?.has(key.replace(/\d+$/, '')) || !/[a-z]/.test(key))) continue;
    if (!mouse) {
      unmatched.push(cleaned);
      continue;
    }
    if (seen.has(mouse.id)) continue;
    seen.add(mouse.id);
    matched.push(mouse);
  }
  return { matched, unmatched };
}

/**
 * Lines a whole pasted map has besides its mice: the location names it groups them under, and the list's own
 * headings. Pass to parseMice so these aren't reported as names it didn't recognize.
 */
export function mapHeadings(locations: string[]): Set<string> {
  return new Set(
    [
      ...locations,
      ...locations.map((name) => LOCATION_ALIASES[name] ?? name),
      'Mice',
      'Uncaught mice',
      'Caught mice',
    ].map(mouseNameKey),
  );
}

/** Letters to add, drop or swap to turn one name into the other. Stops counting past `limit`. */
function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      least = Math.min(least, next[j]);
    }
    if (least > limit) return limit + 1;
    row = next;
  }
  return row[b.length];
}

/**
 * The mouse a misspelt name most likely meant: the one whose name is fewest letters away, allowing a letter wrong in
 * every five. Undefined when nothing is that close, or when two mice are equally close.
 */
export function suggestMouse<T extends PlanMouse & { abbreviated_name?: string }>(
  typed: string,
  mice: T[],
): T | undefined {
  const name = normalizeMouseName(typed);
  if (name.length < 4) return undefined;
  const limit = Math.max(1, Math.floor(name.length / 5));
  let best: T | undefined;
  let bestDistance = limit + 1;
  let tied = false;
  for (const mouse of mice) {
    const distance = Math.min(
      editDistance(name, normalizeMouseName(mouse.name), limit),
      mouse.abbreviated_name ? editDistance(name, normalizeMouseName(mouse.abbreviated_name), limit) : limit + 1,
    );
    if (distance < bestDistance) {
      best = mouse;
      bestDistance = distance;
      tied = false;
    } else if (distance === bestDistance && distance <= limit && mouse !== best) tied = true;
  }
  return tied ? undefined : best;
}

export function formatRate(rate: number): string {
  return rate > 0 && rate < 0.01 ? '<0.01%' : percent(rate, rate < 1 ? 2 : 1);
}

export function formatHunts(hunts: number): string {
  if (!Number.isFinite(hunts)) return 'not every mouse can be caught';
  if (hunts < 1.5) return '~1 hunt';
  if (hunts < 50) return `~${Math.round(hunts)} hunts`;
  return `~${(Math.round(hunts / 5) * 5).toLocaleString('en-US')} hunts`;
}

/**
 * The setups to show before "Show all": the best `limit`, plus the best setup for any mouse they leave out, so
 * every mouse on the map appears somewhere without opening the full list. Keeps the ranked order.
 */
export function initialSetups(ranked: Setup[], limit: number): Setup[] {
  const shown = new Set(ranked.slice(0, limit));
  const covered = new Set([...shown].flatMap((setup) => setup.mice.map((entry) => entry.mouse.id)));
  for (const setup of ranked) {
    const adds = setup.mice.some((entry) => !covered.has(entry.mouse.id));
    if (!adds) continue;
    shown.add(setup);
    for (const entry of setup.mice) covered.add(entry.mouse.id);
  }
  return ranked.filter((setup) => shown.has(setup));
}
