import { itemAliases } from './item-abbreviations';
import { compactSearchText, hasSearchWords, searchWords } from './normalize-search-text';

/**
 * The stat tables on the weapon, base, charm, and bait type pages: their rows, how they sort and filter, and how a
 * view is written to and read from the page's address. Nothing here reads game data, so the browser can use it.
 */

/** The item types that get a stat table, by their classification. */
export const GEAR_KINDS = ['weapon', 'base', 'trinket'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];

export function isGearKind(type: string): type is GearKind {
  return (GEAR_KINDS as readonly string[]).includes(type);
}

/** Where an item comes from, in the order the "Where to get it" column sorts them. */
export const GEAR_SOURCES = ['shop', 'recipe', 'potion', 'store', 'other'] as const;
export type GearSource = (typeof GEAR_SOURCES)[number];

/** The game's cheese effect names by freshness, from -6 to 6, as the catch rate estimator numbers them. */
export const CHEESE_EFFECTS: Record<number, string> = {
  [-6]: 'Uber Stale',
  [-5]: 'Ultimately Stale',
  [-4]: 'Insanely Stale',
  [-3]: 'Extremely Stale',
  [-2]: 'Very Stale',
  [-1]: 'Stale',
  0: 'No Effect',
  1: 'Fresh',
  2: 'Very Fresh',
  3: 'Extremely Fresh',
  4: 'Insanely Fresh',
  5: 'Ultimately Fresh',
  6: 'Uber Fresh',
};

const FRESHNESS = new Map(Object.entries(CHEESE_EFFECTS).map(([level, name]) => [name, Number(level)]));

/** A cheese effect's freshness, 0 for no effect or a name the game hasn't used before. */
export function freshness(effect: string | undefined): number {
  return (effect && FRESHNESS.get(effect)) || 0;
}

/** The shop listing a table row shows: the cheapest one, by gold, among those with the fewest item costs. */
export interface PriceListing {
  gold_cost: number;
  item_costs: unknown[];
  shop: string;
}

export function cheapestListing<T extends PriceListing>(listings: T[]): T | undefined {
  return listings.toSorted(
    (a, b) => a.item_costs.length - b.item_costs.length || a.gold_cost - b.gold_cost || a.shop.localeCompare(b.shop),
  )[0];
}

export interface ShopCell {
  name: string;
  href?: string;
  /** How many other shops sell it at the same price. */
  others: number;
}

export interface GearRow {
  slug: string;
  name: string;
  /** Weapons only, '' for bases and charms. */
  powerType: string;
  power: number;
  /** Percent. */
  bonus: number;
  /** Percent. */
  attraction: number;
  luck: number;
  /** -6 to 6, as in CHEESE_EFFECTS. */
  freshness: number;
  /** The required title's order, 0 when there's none. */
  rank: number;
  limited: boolean;
  sources: GearSource[];
  /** The cheapest shop's gold price, null when no shop sells it or it costs only items. */
  price: number | null;
  /** "3,000 gold", or "1,000 gold + 2 × Rift Circuitry"; '' when no shop sells it. */
  priceText: string;
  shop: ShopCell | null;
  /** The first recipe that makes it, for a crafting planner link. */
  recipe: string | null;
}

export type GearSortKey =
  | 'name'
  | 'powerType'
  | 'power'
  | 'bonus'
  | 'attraction'
  | 'luck'
  | 'freshness'
  | 'rank'
  | 'source'
  | 'price';

export type SortDirection = 'asc' | 'desc';

export interface Sort<K extends string> {
  key: K;
  dir: SortDirection;
}

export type Edition = 'all' | 'limited' | 'regular';

export interface GearFilters {
  query: string;
  /** '' for every power type. */
  powerType: string;
  minPower: number | null;
  maxPower: number | null;
  minLuck: number | null;
  /** A title id: only gear usable at that rank. '' for any rank. */
  rank: string;
  edition: Edition;
}

export interface GearView {
  costs?: boolean;
  filters: GearFilters;
  sort: Sort<GearSortKey>;
}

export const GEAR_SORT_KEYS: readonly GearSortKey[] = [
  'name',
  'powerType',
  'power',
  'bonus',
  'attraction',
  'luck',
  'freshness',
  'rank',
  'source',
  'price',
];

/** Columns whose first click sorts from the top down. Names, ranks, sources, and prices start from the lowest. */
const DESCENDING_FIRST = new Set<string>([
  'power',
  'bonus',
  'attraction',
  'luck',
  'freshness',
  'locations',
  'tradable',
]);

export function defaultGearSort(kind: GearKind): Sort<GearSortKey> {
  return kind === 'trinket' ? { key: 'name', dir: 'asc' } : { key: 'power', dir: 'desc' };
}

export const NO_GEAR_FILTERS: GearFilters = {
  query: '',
  powerType: '',
  minPower: null,
  maxPower: null,
  minLuck: null,
  rank: '',
  edition: 'all',
};

/** The direction a column sorts in when it's first picked. */
export function firstDirection(key: string): SortDirection {
  return DESCENDING_FIRST.has(key) ? 'desc' : 'asc';
}

/** The sort a header click asks for: the same column turns around, another starts in its usual direction. */
export function nextSort<K extends string>(current: Sort<K>, key: K): Sort<K> {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: firstDirection(key) };
}

function nameMatches(row: Pick<GearRow, 'name' | 'slug'>, query: string): boolean {
  const words = searchWords(query);
  if (!words.length) return row.name.includes(query.trim());
  return (
    hasSearchWords(compactSearchText(row.name), words) ||
    itemAliases(row.slug.replaceAll('-', '_'), row.name).includes(compactSearchText(query))
  );
}

export function filterGear(rows: GearRow[], filters: GearFilters, rankOrder: Record<string, number>): GearRow[] {
  const maxRank = filters.rank ? rankOrder[filters.rank] : undefined;
  return rows.filter(
    (row) =>
      (!filters.query.trim() || nameMatches(row, filters.query)) &&
      (!filters.powerType || row.powerType === filters.powerType) &&
      (filters.minPower === null || row.power >= filters.minPower) &&
      (filters.maxPower === null || row.power <= filters.maxPower) &&
      (filters.minLuck === null || row.luck >= filters.minLuck) &&
      (maxRank === undefined || row.rank <= maxRank) &&
      (filters.edition === 'all' || row.limited === (filters.edition === 'limited')),
  );
}

const sourceIndex = (row: GearRow) => GEAR_SOURCES.indexOf(row.sources[0] ?? 'other');

/** The value a column sorts by. Null sorts last whichever way the column is turned. */
function gearValue(row: GearRow, key: GearSortKey): number | string | null {
  switch (key) {
    case 'name':
      return row.name;
    case 'powerType':
      return row.powerType || null;
    case 'source':
      return sourceIndex(row);
    default:
      return row[key];
  }
}

/** Compare two values the way a table column does: nulls last, then numbers or names, then by name. */
function compareValues(a: number | string | null, b: number | string | null, dir: SortDirection): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  const order = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
  return dir === 'asc' ? order : -order;
}

export function sortGear(rows: GearRow[], sort: Sort<GearSortKey>): GearRow[] {
  return rows.toSorted(
    (a, b) =>
      compareValues(gearValue(a, sort.key), gearValue(b, sort.key), sort.dir) ||
      a.name.localeCompare(b.name) ||
      a.slug.localeCompare(b.slug),
  );
}

/** A whole number typed or linked, or null for anything else. */
export function parseCount(value: string | null | undefined): number | null {
  const text = value?.trim().replace(/,/g, '');
  return text && /^\d{1,9}$/.test(text) ? Number(text) : null;
}

const parseDirection = (value: string | null): SortDirection | undefined =>
  value === 'asc' || value === 'desc' ? value : undefined;

/**
 * A view from the address. A value that names nothing on this page (a power type for bases, an unknown title) is
 * dropped, so an old or mistyped link still shows the table.
 */
export function gearViewFromQuery(search: string, kind: GearKind, titles: readonly string[]): GearView {
  const params = new URLSearchParams(search);
  const powerType = params.get('powertype') ?? '';
  const rank = params.get('rank') ?? '';
  const edition = params.get('edition');
  const key = params.get('sort') as GearSortKey | null;
  const fallback = defaultGearSort(kind);
  const sortKey =
    key &&
    GEAR_SORT_KEYS.includes(key) &&
    (kind === 'weapon' || key !== 'powerType') &&
    (kind !== 'trinket' || key !== 'rank')
      ? key
      : undefined;
  return {
    costs: params.get('view') === 'cost' || sortKey === 'price' || sortKey === 'source',
    filters: {
      query: params.get('q') ?? '',
      powerType: kind === 'weapon' && /^[a-z]+$/.test(powerType) ? powerType : '',
      minPower: parseCount(params.get('minpower')),
      maxPower: parseCount(params.get('maxpower')),
      minLuck: parseCount(params.get('minluck')),
      rank: kind !== 'trinket' && titles.includes(rank) ? rank : '',
      edition: edition === 'limited' || edition === 'regular' ? edition : 'all',
    },
    sort: sortKey ? { key: sortKey, dir: parseDirection(params.get('order')) ?? firstDirection(sortKey) } : fallback,
  };
}

/**
 * The address for a view, keeping any other parameters in `base`. Defaults are left out, so the plain page keeps its
 * plain address.
 */
export function gearViewToQuery(view: GearView, kind: GearKind, base = ''): URLSearchParams {
  const params = new URLSearchParams(base);
  const { filters, sort } = view;
  const set = (name: string, value: string | number | null, unset: string | number | null = '') => {
    if (value === null || value === unset) params.delete(name);
    else params.set(name, String(value));
  };
  set('view', view.costs ? 'cost' : '');
  set('q', filters.query.trim());
  set('powertype', filters.powerType);
  set('minpower', filters.minPower);
  set('maxpower', filters.maxPower);
  set('minluck', filters.minLuck);
  set('rank', filters.rank);
  set('edition', filters.edition, 'all');
  const fallback = defaultGearSort(kind);
  const isDefault = sort.key === fallback.key && sort.dir === fallback.dir;
  set('sort', isDefault ? null : sort.key);
  set('order', isDefault || sort.dir === firstDirection(sort.key) ? null : sort.dir);
  return params;
}

/** Whether a view narrows the table at all. */
export function isFiltered(filters: GearFilters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.powerType !== '' ||
    filters.minPower !== null ||
    filters.maxPower !== null ||
    filters.minLuck !== null ||
    filters.rank !== '' ||
    filters.edition !== 'all'
  );
}

export interface BaitRow {
  slug: string;
  name: string;
  /** Position in the site's cheese order (common cheeses first), for the default sort. */
  order: number;
  price: number | null;
  priceText: string;
  shop: ShopCell | null;
  /** Crafting recipes that make it, for crafting planner links. */
  recipes: { type: string; name: string }[];
  /** Whether a potion turns other cheese into it. */
  potion: boolean;
  tradable: boolean;
  /** Where hunters have used it, with catch rate estimator links. */
  locations: { name: string; href: string }[];
}

export type BaitSortKey = 'name' | 'price' | 'recipe' | 'tradable' | 'locations';
export const BAIT_SORT_KEYS: readonly BaitSortKey[] = ['name', 'price', 'recipe', 'tradable', 'locations'];

export const BAIT_SHOW = ['all', 'shop', 'craft', 'recipe', 'potion', 'tradable'] as const;
export type BaitShow = (typeof BAIT_SHOW)[number];

export interface BaitView {
  query: string;
  show: BaitShow;
  sort: Sort<BaitSortKey>;
}

export const DEFAULT_BAIT_SORT: Sort<BaitSortKey> = { key: 'name', dir: 'asc' };

export function matchingLocations(row: BaitRow, query: string) {
  const words = searchWords(query);
  return words.length ? row.locations.filter(({ name }) => hasSearchWords(compactSearchText(name), words)) : [];
}

export function filterBait(rows: BaitRow[], query: string, show: BaitShow): BaitRow[] {
  return rows.filter(
    (row) =>
      (!query.trim() || nameMatches(row, query) || matchingLocations(row, query).length > 0) &&
      (show === 'all' ||
        (show === 'shop' && row.shop !== null) ||
        (show === 'recipe' && row.recipes.length > 0) ||
        (show === 'potion' && row.potion) ||
        (show === 'craft' && (row.recipes.length > 0 || row.potion)) ||
        (show === 'tradable' && row.tradable)),
  );
}

function baitValue(row: BaitRow, key: BaitSortKey): number | null {
  switch (key) {
    case 'name':
      return row.order;
    case 'price':
      return row.price;
    case 'recipe':
      // Craftable first, then made with a potion, then neither.
      return row.recipes.length ? 0 : row.potion ? 1 : 2;
    case 'tradable':
      return Number(row.tradable);
    case 'locations':
      return row.locations.length;
  }
}

export function sortBait(rows: BaitRow[], sort: Sort<BaitSortKey>): BaitRow[] {
  return rows.toSorted(
    (a, b) => compareValues(baitValue(a, sort.key), baitValue(b, sort.key), sort.dir) || a.order - b.order,
  );
}

export function baitViewFromQuery(search: string): BaitView {
  const params = new URLSearchParams(search);
  const key = params.get('sort') as BaitSortKey | null;
  const show = params.get('show') as BaitShow | null;
  const sortKey = key && BAIT_SORT_KEYS.includes(key) ? key : undefined;
  return {
    query: params.get('q') ?? '',
    show: show && BAIT_SHOW.includes(show) ? show : 'all',
    sort: sortKey
      ? { key: sortKey, dir: parseDirection(params.get('order')) ?? firstDirection(sortKey) }
      : DEFAULT_BAIT_SORT,
  };
}

export function baitViewToQuery(view: BaitView, base = ''): URLSearchParams {
  const params = new URLSearchParams(base);
  const query = view.query.trim();
  if (query) params.set('q', query);
  else params.delete('q');
  if (view.show !== 'all') params.set('show', view.show);
  else params.delete('show');
  const isDefault = view.sort.key === DEFAULT_BAIT_SORT.key && view.sort.dir === DEFAULT_BAIT_SORT.dir;
  if (isDefault) params.delete('sort');
  else params.set('sort', view.sort.key);
  if (isDefault || view.sort.dir === firstDirection(view.sort.key)) params.delete('order');
  else params.set('order', view.sort.dir);
  return params;
}
