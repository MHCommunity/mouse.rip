/**
 * The item farming planner's arithmetic: for each place, cheese, and charm with attraction data, how many of an item
 * a hunt brings in with the hunter's trap, and what a target quantity takes in hunts and cheese.
 *
 * Expected drops per hunt = Σ over the mice attracted there of
 * (attraction rate × catch rate × drop chance × average quantity a drop).
 * The catch rate comes from the same engine as the catch rate estimator.
 */

import type { Catalog, Population } from './catch-rate/data';
import { estimate, type Setup } from './catch-rate/engine';
import { EMPTY_SETUP, pickerStage, resolveStage, setupFromParams, setupToParams } from './catch-rate/options';
import { MIN_SAMPLE } from './attraction';

/** One mouse's drops of the item at one location. */
export interface DropAt {
  location: string;
  /** Share of catches that drop at least one, 0–1. */
  chance: number;
  /** Average number a drop gives, at least 1 when it drops. */
  quantity: number;
  /** Catches behind the chance. */
  catches: number;
  /** True when the rate is the mouse's rate across all its locations, not this location's own. */
  pooled: boolean;
}

/** A mouse that drops the item, and where. */
export interface FarmDrop {
  mouse: string;
  name: string;
  at: DropAt[];
}

export interface FarmingItem {
  id: number;
  type: string;
  name: string;
  slug: string;
}

/** Ways to get the item without hunting for it, ready to show. */
export interface OtherSources {
  shops: { shops: { name: string; href?: string; note?: string }[]; price: string; requires?: string }[];
  recipes: { name: string; type: string; ingredients: string }[];
  potions: { text: string; title: string }[];
  smashedFrom: { name: string; slug: string; quantity: number }[];
  convertibles: { name: string; slug?: string }[];
  storePacks: number;
  tradable: boolean;
}

/** Everything the planner needs for one item. */
export interface FarmingData {
  item: FarmingItem;
  drops: FarmDrop[];
  /** Event locations closed at the last data update. */
  closed: string[];
  others: OtherSources;
}

/** Hunts behind an attraction sample, or catches behind a drop rate, below which a figure is a small sample. */
export const SMALL_SAMPLE = MIN_SAMPLE;

/** Expected drops a catch: the drop chance times the average quantity a drop gives. */
export function dropsPerCatch(chance: number, quantity: number): number {
  return chance * quantity;
}

/**
 * Expected drops a hunt. `attraction` is the share of hunts that attract the mouse and `catchRate` the share of
 * those that catch it, both 0–1.
 */
export function expectedDrops(
  mice: { attraction: number; catchRate: number; chance: number; quantity: number }[],
): number {
  return mice.reduce(
    (sum, mouse) => sum + mouse.attraction * mouse.catchRate * dropsPerCatch(mouse.chance, mouse.quantity),
    0,
  );
}

/** Hunts for `quantity` items at `perHunt` a hunt, rounded up; Infinity when the spot never drops it. */
export function huntsNeeded(quantity: number, perHunt: number): number {
  if (quantity <= 0) return 0;
  return perHunt > 0 ? Math.ceil(quantity / perHunt) : Infinity;
}

/** Pieces of cheese those hunts use: a hunt uses a piece when it attracts a mouse. `attraction` is 0–1. */
export function cheeseNeeded(hunts: number, attraction: number): number {
  if (!Number.isFinite(hunts)) return Infinity;
  return Math.ceil(hunts * Math.min(1, Math.max(0, attraction)));
}

export interface SpotMouse {
  type: string;
  name: string;
  /** Share of hunts, 0–1. */
  attraction: number;
  catchRate: number;
  chance: number;
  quantity: number;
  catches: number;
  pooled: boolean;
  /** This mouse's expected drops a hunt. */
  perHunt: number;
}

export interface Spot {
  location: string;
  locationName: string;
  /** As the estimator's stage picker shows it; '-' for none. */
  stage: string;
  cheese: string;
  cheeseName: string;
  /** The charm this spot's attraction data needs, or '' when any charm will do. */
  charm: string;
  charmName: string;
  perHunt: number;
  hunts: number;
  cheesePieces: number;
  /** Share of hunts that attract a mouse at all, 0–1. */
  attraction: number;
  /** Hunts behind the attraction rates; 0 when the source doesn't say. */
  sample: number;
  /** Catches behind the drop rate of the mouse that brings in the most. */
  dropCatches: number;
  fewHunts: boolean;
  fewCatches: boolean;
  closed: boolean;
  /** The mice that drop the item here, most drops first. */
  mice: SpotMouse[];
  /** The catch rate estimator with this spot and the hunter's trap. */
  href: string;
}

export interface RankOptions {
  quantity: number;
  /** Include places whose attraction data needs a charm other than the hunter's own. */
  otherCharms: boolean;
}

/** The trap fields of a setup, without any place in it. */
export function trapOnly(setup: Setup): Setup {
  return { ...setup, location: '', stage: '-', cheese: '', empowered: false };
}

/** The estimator's address for a spot, keeping the hunter's trap. */
export function estimatorHref(trap: Setup, spot: Pick<Spot, 'location' | 'stage' | 'cheese' | 'charm'>): string {
  const params = setupToParams({
    ...trap,
    location: spot.location,
    stage: spot.stage,
    cheese: spot.cheese,
    charm: trap.manual ? '' : spot.charm || trap.charm,
  });
  return '/catch-rate-estimator?' + params.toString();
}

/**
 * Every place, stage, cheese, and charm where the item drops, ranked by expected drops a hunt with this trap.
 * Spots that rest on a small sample go after the rest, as they do in the hunt data tables.
 */
export function rankSpots(
  catalog: Catalog,
  trap: Setup,
  data: Pick<FarmingData, 'drops' | 'closed'>,
  options: RankOptions,
) {
  const droppers = new Map<string, Map<string, { drop: FarmDrop; at: DropAt }>>();
  for (const drop of data.drops) {
    for (const at of drop.at) {
      let byMouse = droppers.get(at.location);
      if (!byMouse) droppers.set(at.location, (byMouse = new Map()));
      byMouse.set(drop.mouse, { drop, at });
    }
  }
  const closed = new Set(data.closed);
  const ownCharm = trap.manual ? '' : trap.charm;
  const spots: Spot[] = [];
  for (const population of catalog.populations) {
    const byMouse = droppers.get(population.location);
    if (!byMouse || !population.mice.some((mouse) => byMouse.has(mouse.type))) continue;
    const special = population.charm !== '-';
    // Entered totals already include the hunter's charm, so they can't stand in for another one.
    if (special && (trap.manual || (!options.otherCharms && population.charm !== ownCharm))) continue;
    const stage = pickerStage(population.stage);
    // Iceberg stages have a sample for each special base; the hunter's base picks which one applies.
    if (resolveStage(catalog, population.location, stage, trap.base) !== population.stage) continue;
    const setup: Setup = {
      ...trap,
      location: population.location,
      stage: population.stage,
      cheese: population.cheese,
      empowered: false,
      charm: special ? population.charm : ownCharm,
    };
    const result = estimate(setup, catalog);
    // The hunter's own charm can have its own data here, which is ranked as its own spot.
    if (!result || result.population !== population) continue;
    const spot = spotFrom(catalog, population, result, byMouse, options.quantity);
    spot.charm = special ? population.charm : '';
    spot.charmName = special ? (catalog.charms.get(population.charm)?.name ?? population.charm) : '';
    spot.stage = stage;
    spot.closed = closed.has(population.location);
    spot.href = estimatorHref(trap, spot);
    if (spot.perHunt > 0) spots.push(spot);
  }
  // An event area that's closed is a poor answer when somewhere open drops the item too.
  const open = spots.filter((spot) => !spot.closed);
  const shown = open.length ? open : spots;
  return shown.sort(
    (a, b) =>
      Number(a.fewHunts || a.fewCatches) - Number(b.fewHunts || b.fewCatches) ||
      b.perHunt - a.perHunt ||
      b.sample - a.sample,
  );
}

/** The first spot at each location in a ranked list, with how many others it stands for. */
export function bestPerLocation(spots: Spot[]): { spot: Spot; others: number }[] {
  const best = new Map<string, { spot: Spot; others: number }>();
  for (const spot of spots) {
    const entry = best.get(spot.location);
    if (entry) entry.others++;
    else best.set(spot.location, { spot, others: 0 });
  }
  return [...best.values()];
}

function spotFrom(
  catalog: Catalog,
  population: Population,
  result: NonNullable<ReturnType<typeof estimate>>,
  byMouse: Map<string, { drop: FarmDrop; at: DropAt }>,
  quantity: number,
): Spot {
  const mice: SpotMouse[] = [];
  for (const mouse of result.mice) {
    const entry = byMouse.get(mouse.type);
    if (!entry) continue;
    const attraction = mouse.attraction / 100;
    const { chance, quantity: each, catches, pooled } = entry.at;
    mice.push({
      type: mouse.type,
      name: mouse.name,
      attraction,
      catchRate: mouse.catchRate,
      chance,
      quantity: each,
      catches,
      pooled,
      perHunt: expectedDrops([{ attraction, catchRate: mouse.catchRate, chance, quantity: each }]),
    });
  }
  mice.sort((a, b) => b.perHunt - a.perHunt);
  const perHunt = mice.reduce((sum, mouse) => sum + mouse.perHunt, 0);
  const attraction = result.overall.attraction / 100;
  const hunts = huntsNeeded(quantity, perHunt);
  const dropCatches = mice[0]?.catches ?? 0;
  return {
    location: population.location,
    locationName: catalog.locationName.get(population.location) ?? population.location,
    stage: population.stage,
    cheese: population.cheese,
    cheeseName: catalog.cheeseName.get(population.cheese) ?? population.cheese,
    charm: '',
    charmName: '',
    perHunt,
    hunts,
    cheesePieces: cheeseNeeded(hunts, attraction),
    attraction,
    sample: population.sample,
    dropCatches,
    fewHunts: population.sample > 0 && population.sample < SMALL_SAMPLE,
    fewCatches: dropCatches < SMALL_SAMPLE,
    closed: false,
    mice,
    href: '',
  };
}

/** Up to a million of an item: more would only overflow the hunt counts. */
export const MAX_QUANTITY = 1_000_000;
export const DEFAULT_QUANTITY = 10;

export function quantityFrom(value: string | null): number {
  const number = Number(value);
  return value && Number.isSafeInteger(number) && number >= 1 ? Math.min(number, MAX_QUANTITY) : DEFAULT_QUANTITY;
}

export const PLANNER_STORAGE_KEY = 'mouse.rip:item-farming-planner';

/** What the planner's address holds: the item, how many, whether to try other charms, and the trap. */
export interface PlannerState {
  /** The item's page slug. */
  item: string;
  quantity: number;
  otherCharms: boolean;
  trap: Setup;
}

export const EMPTY_PLANNER: PlannerState = {
  item: '',
  quantity: DEFAULT_QUANTITY,
  otherCharms: true,
  trap: EMPTY_SETUP,
};

/** Parameters that put a trap in a link, as the estimator reads them. */
export const TRAP_PARAMS = ['weapon', 'base', 'charm', 'type'];

export function plannerFromParams(params: URLSearchParams): PlannerState {
  return {
    item: params.get('item') ?? '',
    quantity: quantityFrom(params.get('quantity')),
    otherCharms: params.get('charms') !== 'mine',
    trap: trapOnly(setupFromParams(params)),
  };
}

/** The planner as a link, leaving out what's at its default. The trap uses the estimator's parameters. */
export function plannerToParams(state: PlannerState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.item) params.set('item', state.item);
  if (state.quantity !== DEFAULT_QUANTITY) params.set('quantity', String(state.quantity));
  if (!state.otherCharms) params.set('charms', 'mine');
  for (const [key, value] of setupToParams(trapOnly(state.trap))) params.set(key, value);
  return params;
}

/** "0.637", "2.45", "12": three significant figures below 10, whole numbers from there. */
export function formatPerHunt(value: number): string {
  if (value >= 10) return Math.round(value).toLocaleString('en-US');
  return value
    .toPrecision(3)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '');
}
