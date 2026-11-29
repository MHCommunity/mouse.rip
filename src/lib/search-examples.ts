import mice from '@/data/generated/mice-search.json';
import type { IndexedMouse } from '@/lib/client-index';
import { getAllGameItems } from '@/lib/game-data';
import { getLocations } from '@/lib/site-data';

/** Always the first example. */
export const FIRST_SEARCH_EXAMPLE = 'Glazy';

/** A best spot needs this many recorded hunts before its cheese is worth showing off. */
const MIN_HUNTS = 5000;

/**
 * Mice to draw the home page's search examples from: ones you can hunt all year, whose search answer shows a minluck
 * and a best cheese from plenty of hunts.
 *
 * Each is named the way a hunter would type it, by its short name, unless search would put something else first: a
 * location that starts with that name ("Acolyte" finds the Acolyte Realm) or an item with exactly that name. Then it's
 * the full name.
 */
export function searchExamplePool(): string[] {
  const locations = getLocations().flatMap((region) => region.locations.map((location) => location.name.toLowerCase()));
  const items = new Set(getAllGameItems().map((item) => item.name.toLowerCase()));
  const taken = (name: string) =>
    items.has(name) || locations.some((location) => location === name || location.startsWith(`${name} `));

  return (mice as IndexedMouse[])
    .filter(
      (mouse) =>
        mouse.group !== 'Event Mice' &&
        (mouse.best?.hunts ?? 0) >= MIN_HUNTS &&
        Boolean(mouse.best?.cheese) &&
        Object.values(mouse.minlucks ?? {}).some((value) => value > 0),
    )
    .map((mouse) => {
      const short = mouse.abbreviated_name;
      return short && !taken(short.toLowerCase()) ? short : mouse.name;
    })
    .filter((name) => name !== FIRST_SEARCH_EXAMPLE);
}
