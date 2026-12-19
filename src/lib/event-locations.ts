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

/** Whether a hunter can go there now: any location with a page, or an event area while its event runs. */
export function isOpenNow(name: string): boolean {
  return !isEventLocation(name) || RUNNING.has(name);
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
