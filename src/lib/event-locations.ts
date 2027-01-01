import regions from '@/data/locations.json';
import events from '@/data/generated/environments-events.json';

/** MHCT logs these areas under their own names; they share a location page here. */
export const LOCATION_ALIASES: Record<string, string> = {
  'Twisted Garden': 'Living Garden',
  'Cursed City': 'Lost City',
  'Sand Crypts': 'Sand Dunes',
};

const PAGES = new Set(regions.flatMap((region) => region.locations.map((location) => location.name)));
/** As of the last data update, which comes from the game weekly. */
const RUNNING = new Set(events.filter((event) => event.status === 'active').map((event) => event.name));

/**
 * Whether an area is only open during an event: the Great Winter Hunt areas, Gloomy Greenwood, the SUPER|brie+
 * Factory, Ronza's Traveling Shoppe and MHCT's catch-all "Event Area". None is in the regions list; the named ones
 * have pages of their own (`EVENT_AREAS`).
 */
export function isEventLocation(name: string): boolean {
  return !PAGES.has(LOCATION_ALIASES[name] ?? name);
}

/** MHCT logs hunts in event areas it has no name for under this one. */
export const CATCH_ALL_EVENT_AREA = 'Event Area';

/**
 * Whether an area is open, given the event areas running. MHCT's catch-all "Event Area" stands for whichever event
 * is on, so it's open while any event area is.
 */
export function isOpenWith(name: string, running: ReadonlySet<string>): boolean {
  if (!isEventLocation(name)) return true;
  return name === CATCH_ALL_EVENT_AREA ? running.size > 0 : running.has(name);
}

/** Whether a hunter can go there now: any location with a page, or an event area while its event runs. */
export function isOpenNow(name: string): boolean {
  return isOpenWith(name, RUNNING);
}

export function locationWithAvailability(name: string): string {
  return isOpenNow(name) ? name : name + ' (event area, closed at last update)';
}

/**
 * Rows at locations open now, or every row when there are none. An event that isn't running is a poor answer to
 * "where do I get this" when somewhere else works, but it's the right one for a mouse that lives only there.
 */
export function preferOpen<T>(rows: T[], locations: (row: T) => string | string[]): T[] {
  const open = (row: T) => [locations(row)].flat().some(isOpenNow);
  return rows.some(open) ? rows.filter(open) : rows;
}

/** An event area's page, built from the location template. */
export interface EventArea {
  /** The page's route id, made from the name like the regions list's ("Ice Fortress" is `ice-fortress`). */
  id: string;
  environmentId: string;
  name: string;
  /** Its event's key in the game data, like `gwh`. */
  event: string;
  open: boolean;
  /** The rank it opens at. */
  title: string;
  titleName: string;
  description: string;
  /** The game's list of mice for an area goes by another name for Ronza's. */
  miceRegion: string;
}

const MICE_REGIONS: Record<string, string> = { ronzas_traveling_shoppe: "Ronza's Shoppe" };

/** "Ronza's Traveling Shoppe" is `ronzas-traveling-shoppe`, "SUPER|brie+ Factory" is `super-brie-factory`. */
export function eventAreaSlug(name: string): string {
  return name
    .toLowerCase()
    .replaceAll(/['’]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const EVENT_AREAS: EventArea[] = events.map((area) => ({
  id: eventAreaSlug(area.name),
  environmentId: area.id,
  name: area.name,
  event: area.event,
  open: area.status === 'active',
  title: area.title,
  titleName: area.title_formatted,
  description: area.description,
  miceRegion: MICE_REGIONS[area.id] ?? area.name,
}));

export function getEventArea(id: string): EventArea | undefined {
  return EVENT_AREAS.find((area) => area.id === id);
}

/** The event area page for a name MHCT or the game uses, if it has one. */
export function eventAreaPath(name: string): string | undefined {
  const area = EVENT_AREAS.find((entry) => entry.name === name || entry.miceRegion === name);
  return area && '/locations/' + area.id;
}

/** The game's square picture of an event area, kept in this repo (i.mouse.rip has none). */
export function eventAreaImageUrl(environmentId: string): string {
  return '/images/locations/events/' + environmentId + '.jpg';
}
