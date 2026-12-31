import lookup from '@/data/generated/name-lookup.json';
import { bestAttractionRow } from './attraction';
import { compareCheeseOrder } from './cheese-order';
import { getMiceForRegionName, getMouseAttraction, mouseSlug } from './game-data';
import { minlucksByValue } from './power-types';
import { getResourcesForLocation } from './site-data';
import { toolArt } from '@/components/field-guide/tools';
import type { AttractionRow, Mouse } from '@/types';

const cheeseLookup = lookup.cheese as Record<string, string>;

export interface LocationMouse {
  mouse: Mouse;
  slug: string;
  best?: AttractionRow;
  minluck?: { value: number; types: string[] };
}

export interface CheeseGroup {
  cheese: string | null;
  mice: LocationMouse[];
}

export function cheeseSlug(cheese: string): string | undefined {
  const key = cheese.trim().toLowerCase();
  return cheeseLookup[key] ?? cheeseLookup[`${key} cheese`];
}

/** The best charm-free attraction row for a mouse here, skipping tiny samples when possible. */
function bestRowAt(mouseId: number, locationName: string): AttractionRow | undefined {
  return bestAttractionRow(
    getMouseAttraction(mouseId).filter((row) => row.location === locationName && row.charm === null),
  );
}

/**
 * Every mouse the game lists for this location, grouped by the cheese that
 * attracts each one best here. Common cheeses come first, then groups by size,
 * then mice with no attraction data.
 */
export function getLocationMiceByCheese(locationName: string): { groups: CheeseGroup[]; total: number } {
  const mice = getMiceForRegionName(locationName).map<LocationMouse>((mouse) => ({
    mouse,
    slug: mouseSlug(mouse.type),
    best: bestRowAt(mouse.id, locationName),
    minluck: minlucksByValue(mouse.minlucks)[0],
  }));

  const byCheese = new Map<string | null, LocationMouse[]>();
  for (const entry of mice) {
    const key = entry.best?.cheese ?? null;
    byCheese.set(key, [...(byCheese.get(key) ?? []), entry]);
  }

  const groups = [...byCheese.entries()].map(([cheese, entries]) => ({
    cheese,
    mice: entries.sort((a, b) => (b.best?.rate ?? 0) - (a.best?.rate ?? 0) || a.mouse.name.localeCompare(b.mouse.name)),
  }));

  groups.sort((a, b) => {
    if (a.cheese === null) return 1;
    if (b.cheese === null) return -1;
    return (
      compareCheeseOrder(a.cheese, b.cheese) ||
      b.mice.length - a.mice.length ||
      (b.mice[0].best?.rate ?? 0) - (a.mice[0].best?.rate ?? 0)
    );
  });

  return { groups, total: mice.length };
}

/** A resource tagged to more locations than this is general advice, not about this place. */
const MAX_LOCAL_LOCATIONS = 10;

/**
 * Only guides and tools written for this location. Site-wide ones, and broad ones like the Essentials guide that's
 * tagged to every early location, are on /guides and /tools. A location the catch rate tools know gets its on-site
 * calculator as a separate tool card.
 */
export function localResourcesFor(locationId: string, hasCatchRateLocation: boolean) {
  const resources = getResourcesForLocation(locationId);
  const isLocal = (resource: (typeof resources)[number]) =>
    !resource.locations?.includes('all') && (resource.locations?.length ?? 0) <= MAX_LOCAL_LOCATIONS;
  const localTool = hasCatchRateLocation
    ? resources.find(
        (r) => isLocal(r) && r.category === 'tool' && r.url.startsWith('/') && Object.hasOwn(toolArt, r.url.slice(1)),
      )
    : undefined;
  const localResources = resources.filter((resource) => isLocal(resource) && resource !== localTool);
  return { localTool, localResources };
}

/** Trims a game description to its first sentence, for a card. */
export function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
}
