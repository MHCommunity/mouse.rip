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
 * Factory, Ronza's Traveling Shoppe and MHCT's catch-all "Event Area". These are the areas with no location page.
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
