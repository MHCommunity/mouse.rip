import regions from '@/data/locations.json';

/** MHCT logs these areas under their own names; they share a location page here. */
export const LOCATION_ALIASES: Record<string, string> = {
  'Twisted Garden': 'Living Garden',
  'Cursed City': 'Lost City',
  'Sand Crypts': 'Sand Dunes',
};

const PAGES = new Set(regions.flatMap((region) => region.locations.map((location) => location.name)));

/**
 * Whether an area is only open during an event: the Great Winter Hunt areas, Gloomy Greenwood, the SUPER|brie+
 * Factory, Ronza's Traveling Shoppe and MHCT's catch-all "Event Area". These are the areas with no location page.
 */
export function isEventLocation(name: string): boolean {
  return !PAGES.has(LOCATION_ALIASES[name] ?? name);
}

/**
 * Rows at year-round locations, or every row when there are none. An event area is a poor answer to "where do I
 * get this" when somewhere else works all year, but it's the right one for a mouse like Glazy that lives only there.
 */
export function preferYearRound<T>(rows: T[], locations: (row: T) => string | string[]): T[] {
  const yearRound = (row: T) => [locations(row)].flat().some((name) => !isEventLocation(name));
  return rows.some(yearRound) ? rows.filter(yearRound) : rows;
}
