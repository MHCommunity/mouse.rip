/**
 * Filtering and sorting the client-side mouse index by where a mouse lives, its group, its event, and its stats.
 * Shared by the /mice browser and the minlucks table. The places come from the server (see mice-filters-places.ts),
 * so the browser doesn't download the location data to name them.
 */

import { isWeakTo } from '@/lib/power-types';
import { compactSearchText } from '@/lib/normalize-search-text';

/** In name order, put White Mouse ahead of Amplified White Mouse for "white". */
export function exactMouseFirst<T extends { name: string }>(matches: T[], query: string): T[] {
  const name = compactSearchText(query);
  if (!name) return matches;
  const index = matches.findIndex((mouse) => {
    const full = compactSearchText(mouse.name);
    return full === name || full === name + 'mouse';
  });
  return index > 0 ? [matches[index], ...matches.slice(0, index), ...matches.slice(index + 1)] : matches;
}

/** An area a mouse can live in: a location with a page, or an event area. */
export interface MousePlace {
  /** The game's id for the area, as each mouse in mice-search.json lists them. */
  id: string;
  /** The address's value: the location page's slug, or the game id with dashes for an event area. */
  slug: string;
  name: string;
  /** The region's slug, as locations.json has it; '' for an event area, which is in no region. */
  region: string;
}

export interface MouseRegion {
  slug: string;
  name: string;
}

/** The fields of the mouse index the filters read. */
export interface FilterableMouse {
  name: string;
  group: string;
  subgroup?: string;
  points?: number;
  gold?: number;
  wisdom?: number;
  power?: number;
  eff?: Record<string, number>;
  env?: string[];
}

/** The game's group for event mice. Each event is a subgroup of it. */
export const EVENT_GROUP = 'Event Mice';

/** The event filter's values, besides the name of one event. '' is every mouse. */
export const EVENT_ONLY = 'only';
export const EVENT_NONE = 'none';

export const MOUSE_SORTS = [
  { value: 'name', label: 'Name' },
  { value: 'points', label: 'Points' },
  { value: 'gold', label: 'Gold' },
  { value: 'wisdom', label: 'Wisdom' },
  { value: 'power', label: 'Power' },
] as const;

export type MouseSort = (typeof MOUSE_SORTS)[number]['value'];
export type MouseStat = Exclude<MouseSort, 'name'>;

export function isMouseSort(value: string | null | undefined): value is MouseSort {
  return MOUSE_SORTS.some((sort) => sort.value === value);
}

export interface MouseFilters {
  /** A location's slug. */
  location: string;
  /** A region's slug. */
  region: string;
  /** A group's name, as the game writes it. */
  group: string;
  /** A subgroup's name; only counts with a group. */
  subgroup: string;
  /** EVENT_ONLY, EVENT_NONE, the name of one event, or '' for every mouse. */
  event: string;
  /** A power type the mouse is weak to. */
  weakTo: string | null;
}

export const NO_FILTERS: MouseFilters = {
  location: '',
  region: '',
  group: '',
  subgroup: '',
  event: '',
  weakTo: null,
};

/** The filter values a link carries, keyed as the address writes them. */
export const FILTER_PARAMS = {
  location: 'location',
  region: 'region',
  group: 'group',
  subgroup: 'subgroup',
  event: 'event',
} as const;

/**
 * The filters a link asks for. A location or region the site doesn't know is dropped, so an old or mistyped link
 * shows every mouse rather than none. Group and event names are kept as written: the browser checks them against
 * the mice once they load.
 */
export function filtersFromParams(
  params: URLSearchParams,
  places: readonly MousePlace[],
  regions: readonly MouseRegion[],
): Omit<MouseFilters, 'weakTo'> {
  const location = params.get(FILTER_PARAMS.location) ?? '';
  const region = params.get(FILTER_PARAMS.region) ?? '';
  const group = params.get(FILTER_PARAMS.group) ?? '';
  return {
    location: places.some((place) => place.slug === location) ? location : '',
    region: regions.some((known) => known.slug === region) ? region : '',
    group,
    subgroup: group ? (params.get(FILTER_PARAMS.subgroup) ?? '') : '',
    event: params.get(FILTER_PARAMS.event) ?? '',
  };
}

/**
 * The filters with any group, subgroup, or event the site doesn't have dropped, so a link with an old name or a typing
 * mistake shows them all. Leave out the events to drop any event filter.
 */
export function knownFilters<F extends Omit<MouseFilters, 'weakTo'>>(
  filters: F,
  groups: readonly { name: string; subgroups: readonly string[] }[],
  events?: readonly string[],
): F {
  const group = groups.find(({ name }) => name === filters.group);
  const event = filters.event;
  return {
    ...filters,
    group: group ? filters.group : '',
    subgroup: group?.subgroups.includes(filters.subgroup) ? filters.subgroup : '',
    event: events && (event === EVENT_ONLY || event === EVENT_NONE || events.includes(event)) ? event : '',
  };
}

/** Writes the filters into the address's parameters, leaving out the ones not set. */
export function writeFilterParams(params: URLSearchParams, filters: Omit<MouseFilters, 'weakTo'>): void {
  for (const key of Object.keys(FILTER_PARAMS) as (keyof typeof FILTER_PARAMS)[]) {
    const value = key === 'subgroup' && !filters.group ? '' : filters[key];
    if (value) params.set(FILTER_PARAMS[key], value);
    else params.delete(FILTER_PARAMS[key]);
  }
}

/** Whether any filter besides a power type is set. */
export function hasPlaceOrGroupFilter(filters: Omit<MouseFilters, 'weakTo'>): boolean {
  return Boolean(filters.location || filters.region || filters.group || filters.event);
}

/** The event a mouse belongs to (its subgroup in Event Mice), or undefined for a mouse from no event. */
export function mouseEvent(mouse: Pick<FilterableMouse, 'group' | 'subgroup'>): string | undefined {
  return mouse.group === EVENT_GROUP ? mouse.subgroup || EVENT_GROUP : undefined;
}

/** Every event the mice belong to, in name order. */
export function eventsOf(mice: readonly Pick<FilterableMouse, 'group' | 'subgroup'>[]): string[] {
  const events = new Set<string>();
  for (const mouse of mice) {
    const event = mouseEvent(mouse);
    if (event) events.add(event);
  }
  return [...events].sort((a, b) => a.localeCompare(b));
}

/** The subgroups of a group, in name order. */
export function subgroupsOf(mice: readonly Pick<FilterableMouse, 'group' | 'subgroup'>[], group: string): string[] {
  const subgroups = new Set<string>();
  for (const mouse of mice) {
    if (mouse.group === group && mouse.subgroup) subgroups.add(mouse.subgroup);
  }
  return [...subgroups].sort((a, b) => a.localeCompare(b));
}

/** Every group the mice are in, in name order. */
export function groupsOf(mice: readonly Pick<FilterableMouse, 'group'>[]): string[] {
  return [...new Set(mice.map((mouse) => mouse.group).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/**
 * A test for the filters, made once per change of filters rather than once per mouse. A mouse with no areas listed
 * (some event and prize mice) never matches a location or region.
 */
export function mouseFilter(filters: MouseFilters, places: readonly MousePlace[]): (mouse: FilterableMouse) => boolean {
  const location = filters.location ? places.find((place) => place.slug === filters.location) : undefined;
  const regionIds = filters.region
    ? new Set(places.filter((place) => place.region === filters.region).map((place) => place.id))
    : undefined;
  const subgroup = filters.group ? filters.subgroup : '';

  return (mouse) => {
    if (filters.weakTo && !isWeakTo(mouse.eff, filters.weakTo)) return false;
    if (filters.location && !(location && mouse.env?.includes(location.id))) return false;
    if (regionIds && !mouse.env?.some((id) => regionIds.has(id))) return false;
    if (filters.group && mouse.group !== filters.group) return false;
    if (subgroup && mouse.subgroup !== subgroup) return false;
    if (filters.event) {
      const event = mouseEvent(mouse);
      if (filters.event === EVENT_ONLY) return event !== undefined;
      if (filters.event === EVENT_NONE) return event === undefined;
      return event === filters.event;
    }
    return true;
  };
}

/** A stat of a mouse, or undefined when the game data has none for it. */
export function mouseStat(mouse: FilterableMouse, stat: MouseStat): number | undefined {
  const value = mouse[stat];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * The mice in a new array, by name or highest stat first. Ties go by name, and mice with no figure for the stat go
 * last.
 */
export function sortMice<T extends FilterableMouse>(mice: readonly T[], sort: MouseSort): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  if (sort === 'name') return [...mice].sort(byName);
  return [...mice].sort((a, b) => {
    const left = mouseStat(a, sort);
    const right = mouseStat(b, sort);
    if (left === undefined || right === undefined) {
      return left === right ? byName(a, b) : left === undefined ? 1 : -1;
    }
    return right - left || byName(a, b);
  });
}
