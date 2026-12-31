/**
 * The upgrade planner's maths: what a hunter can buy at their rank, what it costs, and how much each weapon or base
 * would raise their catch rate.
 *
 * A catch rate here is the estimator's: the share of the mice a setup attracts that it catches, with no charm. The
 * "before" is the best pair the hunter owns, and the "after" is the best pair once the new item is added.
 */

import type { OwnedItems } from './catch-rate/camp';
import type { Catalog, Item } from './catch-rate/data';
import { estimate, type Setup, type Trap } from './catch-rate/engine';
import { applyChanges, EMPTY_SETUP, resolveStage, setupFromParams, setupToParams } from './catch-rate/options';
import type { UpgradeCatalog, UpgradeOption, UpgradePart, UpgradePath, UpgradeSource } from './upgrade-catalog';

export interface Cost {
  source: UpgradeSource;
  /** The shops the hunter's rank reaches. */
  places: UpgradeSource['places'];
  /** Gold for the item, plus the gold to buy any parts a shop sells for gold alone. */
  gold: number;
  /** Parts counted in `gold`. */
  bought: UpgradePart[];
  /** Parts no shop sells for gold, which the hunter has to find. */
  found: UpgradePart[];
}

/** Why an item can't be bought yet, from the way that comes closest. */
export type Blocked =
  | { reason: 'needs'; needs: string[][] }
  | { reason: 'rank'; rank: number }
  | { reason: 'closed' }
  | { reason: 'owned' };

const owns = (owned: OwnedItems, type: string) => owned.weapons.includes(type) || owned.bases.includes(type);

function costOf(source: UpgradeSource, rank: number): Cost {
  const bought = source.parts.filter((part) => part.gold !== undefined);
  return {
    source,
    places: source.places.filter((place) => place.rank <= rank),
    gold: source.gold + bought.reduce((sum, part) => sum + part.gold! * part.quantity, 0),
    bought,
    found: source.parts.filter((part) => part.gold === undefined),
  };
}

/** The cheapest way the hunter can buy an item now, or what stands in the way. */
export function cheapestCost(option: UpgradeOption, rank: number, owned: OwnedItems): Cost | Blocked {
  if (owns(owned, option.type)) return { reason: 'owned' };
  const missing = (source: UpgradeSource) => source.needs.filter((group) => !group.some((type) => owns(owned, type)));
  const ready = option.sources
    .filter((source) => !source.closed && source.rank <= rank && missing(source).length === 0)
    .map((source) => costOf(source, rank))
    .sort((a, b) => a.found.length - b.found.length || a.gold - b.gold);
  if (ready[0]) return ready[0];
  const open = option.sources.filter((source) => !source.closed);
  const reachable = open.filter((source) => source.rank <= rank);
  if (reachable.length) return { reason: 'needs', needs: missing(reachable[0]) };
  if (open.length) return { reason: 'rank', rank: Math.min(...open.map((source) => source.rank)) };
  return { reason: 'closed' };
}

export const isCost = (value: Cost | Blocked): value is Cost => 'source' in value;

/** A pair of a weapon and base, and how it does at one location. */
export interface Pair {
  weapon: string;
  base: string;
  /** Share of attracted mice caught, 0–1. */
  catchRate: number;
  /** Catches per 100 hunts, for breaking ties. */
  catches: number;
  trap: Trap;
}

function rate(catalog: Catalog, setup: Setup, weapon: string, base: string): Pair | undefined {
  const stage = resolveStage(catalog, setup.location, setup.stage, base);
  const result = estimate({ ...setup, stage, weapon, base }, catalog);
  if (!result) return undefined;
  return { weapon, base, catchRate: result.overall.catchRate, catches: result.overall.catches, trap: result.trap };
}

const better = (a: Pair | undefined, b: Pair | undefined) =>
  !b ? a : !a ? b : b.catchRate > a.catchRate || (b.catchRate === a.catchRate && b.catches > a.catches) ? b : a;

/** What the hunter owns, measured at one location. */
export interface Standing {
  setup: Setup;
  best?: Pair;
  /** The owned bases and weapons that do best here, to try new items with. */
  bases: string[];
  weapons: string[];
  /** The best owned weapon of each power type, with the best base. */
  byType: Map<string, Pair>;
}

/** Above this many pairs, find the best by turns: weapons with one base, then bases with the leading weapons. */
const FULL_SEARCH = 400;
const SHORTLIST = 3;

/** How the hunter's own gear does at a location. */
export function standing(catalog: Catalog, setup: Setup, owned: OwnedItems): Standing {
  const weapons = owned.weapons.filter((type) => catalog.weapons.has(type));
  const bases = owned.bases.filter((type) => catalog.bases.has(type));
  const byWeapon = new Map<string, Pair>();
  const byBase = new Map<string, Pair>();
  const note = (pair: Pair | undefined) => {
    if (!pair) return;
    byWeapon.set(pair.weapon, better(byWeapon.get(pair.weapon), pair)!);
    byBase.set(pair.base, better(byBase.get(pair.base), pair)!);
  };
  if (weapons.length * bases.length <= FULL_SEARCH) {
    for (const weapon of weapons) for (const base of bases) note(rate(catalog, setup, weapon, base));
  } else {
    // The base that adds the most power and luck is the one to start from.
    const start = bases
      .map((type) => catalog.bases.get(type)!)
      .sort((a, b) => b.power * (1 + b.bonus / 100) + b.luck * 100 - (a.power * (1 + a.bonus / 100) + a.luck * 100))[0];
    for (const weapon of weapons) note(rate(catalog, setup, weapon, start.type));
    const leaders = ranked(byWeapon).slice(0, 5);
    for (const weapon of leaders) for (const base of bases) note(rate(catalog, setup, weapon, base));
    const base = ranked(byBase)[0];
    for (const weapon of weapons) note(rate(catalog, setup, weapon, base));
  }
  const best = [...byWeapon.values()].reduce<Pair | undefined>(better, undefined);
  const byType = new Map<string, Pair>();
  if (best) {
    for (const weapon of weapons) {
      const pair = rate(catalog, setup, weapon, best.base);
      const type = catalog.weapons.get(weapon)!.powerType;
      if (pair) byType.set(type, better(byType.get(type), pair)!);
    }
  }
  return {
    setup,
    best,
    bases: ranked(byBase).slice(0, SHORTLIST),
    weapons: ranked(byWeapon).slice(0, SHORTLIST),
    byType,
  };
}

function ranked(pairs: Map<string, Pair>): string[] {
  return [...pairs.entries()]
    .sort(([, a], [, b]) => b.catchRate - a.catchRate || b.catches - a.catches)
    .map(([type]) => type);
}

/** A catch rate before and after buying an item, with the pair that gives the "after". */
export interface Change {
  before: number;
  after: number;
  /** The best pair with the new item, which may be the pair the hunter already has. */
  pair?: Pair;
  beforePair?: Pair;
}

/** The best the hunter could do at a location with one more item. */
function withItem(catalog: Catalog, place: Standing, option: UpgradeOption): Change | undefined {
  if (!place.best) return undefined;
  const pairs =
    option.kind === 'weapon'
      ? place.bases.map((base) => rate(catalog, place.setup, option.type, base))
      : place.weapons.map((weapon) => rate(catalog, place.setup, weapon, option.type));
  const top = pairs.reduce<Pair | undefined>(better, undefined);
  const after = better(place.best, top)!;
  return { before: place.best.catchRate, after: after.catchRate, pair: after, beforePair: place.best };
}

/** A new weapon against the hunter's best of its power type, both on their best base. */
function againstType(catalog: Catalog, place: Standing, option: UpgradeOption): Change | undefined {
  if (option.kind !== 'weapon' || !place.best) return undefined;
  const pair = rate(catalog, place.setup, option.type, place.best.base);
  if (!pair) return undefined;
  const current = place.byType.get(catalog.weapons.get(option.type)!.powerType);
  return { before: current?.catchRate ?? 0, after: pair.catchRate, pair, beforePair: current };
}

export interface Upgrade {
  option: UpgradeOption;
  item: Item;
  cost: Cost;
  affordable: boolean;
  /** At the location the hunter picked, and at the next one their rank unlocks. */
  here?: Change;
  next?: Change;
  /** Weapons only: against the hunter's best weapon of the same power type, here and at the next location. */
  ofType?: Change;
  nextOfType?: Change;
  /** The new item's power and luck, less those of the owned item it's compared with. */
  power: number;
  luck: number;
  /** What it's compared with: the best owned weapon of its power type, or the base in the best owned pair. */
  versus?: string;
}

/**
 * Catch rate points (0–100) gained here for each million gold spent. Only an item bought with gold has a value for
 * the gold: one traded for King's Credits or crafted from parts the hunter collects has none.
 */
export function valueOf(upgrade: Upgrade): number {
  const gain = gainOf(upgrade.here);
  return gain > 0 && upgrade.cost.gold > 0 ? (gain * 100 * 1_000_000) / upgrade.cost.gold : 0;
}

/** A change in catch rate, in 0–1, ignoring differences too small to show. */
export function gainOf(change: Change | undefined): number {
  if (!change) return 0;
  const gain = change.after - change.before;
  return gain > 0.0005 ? gain : 0;
}

export type SortBy = 'value' | 'gain';

/**
 * Items with a gain here, split by how they're paid for. Those bought with gold come best value first (most catch
 * rate for the gold) or biggest gain first. Those with no gold cost, traded or crafted from items the hunter
 * collects, come biggest gain first.
 */
export function rankUpgrades(upgrades: Upgrade[], sort: SortBy): { gold: Upgrade[]; items: Upgrade[] } {
  const gaining = upgrades.filter((upgrade) => gainOf(upgrade.here) > 0);
  const byGain = (a: Upgrade, b: Upgrade) =>
    gainOf(b.here) - gainOf(a.here) || a.cost.gold - b.cost.gold || a.option.name.localeCompare(b.option.name);
  return {
    gold: gaining
      .filter((upgrade) => upgrade.cost.gold > 0)
      .sort((a, b) => (sort === 'value' ? valueOf(b) - valueOf(a) : 0) || byGain(a, b)),
    items: gaining.filter((upgrade) => upgrade.cost.gold === 0).sort(byGain),
  };
}

export interface PlannerInput {
  /** The hunter's rank order. */
  rank: number;
  /** Gold on hand; undefined to show everything at the hunter's rank. */
  gold?: number;
  owned: OwnedItems;
  /** Where the hunter is hunting: location, stage, cheese, and shield. The weapon and base are ignored. */
  setup: Setup;
  /** The first location the next rank opens, set up the same way, if there is one with hunt records. */
  next?: Setup;
}

export interface Plan {
  here: Standing;
  next?: Standing;
  /** Everything the hunter can buy at their rank, compared. */
  upgrades: Upgrade[];
  /** Items not on sale to them yet, by type, and why. */
  blocked: Map<string, Blocked>;
}

/** Every weapon and base the hunter can buy, measured where they hunt and where they go next. */
export function plan(catalog: Catalog, upgrades: UpgradeCatalog, input: PlannerInput): Plan {
  const here = standing(catalog, input.setup, input.owned);
  const next = input.next ? standing(catalog, input.next, input.owned) : undefined;
  const list: Upgrade[] = [];
  const blocked = new Map<string, Blocked>();
  for (const option of upgrades.options) {
    const item = (option.kind === 'weapon' ? catalog.weapons : catalog.bases).get(option.type);
    if (!item) continue;
    const cost = cheapestCost(option, input.rank, input.owned);
    if (!isCost(cost)) {
      blocked.set(option.type, cost);
      continue;
    }
    const ofType = againstType(catalog, here, option);
    const versus =
      option.kind === 'weapon'
        ? (ofType?.beforePair?.weapon ?? strongestOfType(catalog, input.owned, item.powerType))
        : here.best?.base;
    const compared = versus ? (option.kind === 'weapon' ? catalog.weapons : catalog.bases).get(versus) : undefined;
    list.push({
      option,
      item,
      cost,
      affordable: input.gold === undefined || cost.gold <= input.gold,
      here: withItem(catalog, here, option),
      next: next && withItem(catalog, next, option),
      ofType,
      nextOfType: next && againstType(catalog, next, option),
      power: item.power - (compared?.power ?? 0),
      luck: item.luck - (compared?.luck ?? 0),
      versus: compared?.type,
    });
  }
  return { here, next, upgrades: list, blocked };
}

/** The owned weapon of a power type with the most power, when catch rates can't say which is best. */
function strongestOfType(catalog: Catalog, owned: OwnedItems, powerType: string): string | undefined {
  return owned.weapons
    .map((type) => catalog.weapons.get(type))
    .filter((item): item is Item => item?.powerType === powerType)
    .sort((a, b) => b.power - a.power || b.luck - a.luck)[0]?.type;
}

/**
 * The next step the trap progression guide gives, after the furthest one the hunter owns. Skips optional steps and
 * items no shop or recipe offers, such as the Fan Base.
 */
export function nextOnPath(
  path: UpgradePath,
  owned: OwnedItems,
  offered: (type: string) => boolean,
): { type: string; row: number } | undefined {
  let reached = -1;
  path.rows.forEach((row, index) => {
    if (row.types.some((type) => owns(owned, type))) reached = index;
  });
  for (let index = reached + 1; index < path.rows.length; index++) {
    const row = path.rows[index];
    if (row.optional || row.types.some((type) => owns(owned, type))) continue;
    const type = row.types.find(offered);
    if (type) return { type, row: index };
  }
}

/**
 * Best first by a measure for the gold. Items bought with gold come first, since a hunter at the start can't count
 * on King's Credits or event materials, and an item with no gold cost is a choice only when nothing else gains.
 */
function bestFor(upgrades: Upgrade[], measure: (upgrade: Upgrade) => number): Upgrade | undefined {
  const scored = upgrades.filter((upgrade) => measure(upgrade) > 0);
  const forGold = scored
    .filter((upgrade) => upgrade.cost.gold > 0)
    .sort((a, b) => measure(b) / b.cost.gold - measure(a) / a.cost.gold || measure(b) - measure(a));
  return forGold[0] ?? scored.sort((a, b) => measure(b) - measure(a))[0];
}

/**
 * For one power type (or bases): the guide's next step, and the item that adds the most catch rate for the gold
 * here. Where no item changes the catch rate here, the one with the most extra power for the gold.
 */
export function pickForType(
  plan: Plan,
  kind: 'weapon' | 'base',
  powerType: string | undefined,
  path: UpgradePath | undefined,
  owned: OwnedItems,
): { path?: { type: string; upgrade?: Upgrade; blocked?: Blocked }; best?: Upgrade } {
  const ofKind = plan.upgrades.filter(
    (upgrade) => upgrade.option.kind === kind && (kind === 'base' || upgrade.item.powerType === powerType),
  );
  const offered = (type: string) => plan.blocked.has(type) || ofKind.some((upgrade) => upgrade.option.type === type);
  const step = path && nextOnPath(path, owned, offered);
  const affordable = ofKind.filter((upgrade) => upgrade.affordable);
  const gain = (upgrade: Upgrade) => gainOf(kind === 'weapon' ? upgrade.ofType : upgrade.here);
  return {
    path: step && {
      type: step.type,
      upgrade: ofKind.find((upgrade) => upgrade.option.type === step.type),
      blocked: plan.blocked.get(step.type),
    },
    best: bestFor(affordable, gain) ?? bestFor(affordable, (upgrade) => upgrade.power),
  };
}

/** Where to compare: a location set up with its most hunted stage and cheese. */
export function setupAt(catalog: Catalog, location: string, goldenShield: boolean): Setup {
  return applyChanges(catalog, { ...EMPTY_SETUP, goldenShield }, { location });
}

/** The first location with hunt records that a rank above the hunter's opens. */
export function nextLocation(upgrades: UpgradeCatalog, rank: number): { id: string; rank: string } | undefined {
  for (const next of upgrades.ranks) {
    if (next.order > rank && next.locations[0]) return { id: next.locations[0].id, rank: next.name };
  }
}

/** The last location the hunter's rank opened, as somewhere to start. */
export function latestLocation(upgrades: UpgradeCatalog, rank: number): string | undefined {
  return upgrades.ranks
    .filter((entry) => entry.order <= rank && entry.locations.length)
    .at(-1)
    ?.locations.at(-1)?.id;
}

/** What the planner's form holds, as its shareable link and saved visit carry it. */
export interface PlannerSettings {
  /** Rank id, '' until chosen. */
  rank: string;
  gold?: number;
  /** Location, stage, cheese, and shield. */
  setup: Setup;
  sort: SortBy;
  /** List items that cost more gold than the hunter has. */
  overBudget: boolean;
}

/** The most gold the form takes. */
export const MAX_GOLD = 1_000_000_000_000;

export function plannerSettingsFromParams(params: URLSearchParams): PlannerSettings {
  const { location, stage, cheese, empowered, goldenShield } = setupFromParams(params);
  const gold = Number(params.get('gold') ?? '');
  return {
    rank: params.get('rank') ?? '',
    gold: params.get('gold') && Number.isSafeInteger(gold) && gold >= 0 && gold <= MAX_GOLD ? gold : undefined,
    setup: { ...EMPTY_SETUP, location, stage, cheese, empowered, goldenShield },
    sort: params.get('sort') === 'gain' ? 'gain' : 'value',
    overBudget: params.get('all') === '1',
  };
}

export function plannerSettingsToParams({ rank, gold, setup, sort, overBudget }: PlannerSettings): URLSearchParams {
  const params = new URLSearchParams();
  if (rank) params.set('rank', rank);
  if (gold !== undefined) params.set('gold', String(gold));
  const { location, stage, cheese, empowered, goldenShield } = setup;
  for (const [key, value] of setupToParams({ ...EMPTY_SETUP, location, stage, cheese, empowered, goldenShield }))
    params.set(key, value);
  if (sort === 'gain') params.set('sort', 'gain');
  if (overBudget) params.set('all', '1');
  return params;
}
