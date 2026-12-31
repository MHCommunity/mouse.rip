import miceRegions from '@/data/generated/mice-regions.json';
import { POWER_TYPES, bestPowerTypes, isWeakTo } from '@/lib/power-types';
import { getLocations } from '@/lib/site-data';
import { EVENT_AREAS, isOpenNow } from '@/lib/event-locations';
import type { MiceRegion, Mouse } from '@/types';

export interface GroupLocation {
  name: string;
  /** The location page, for a location in the regions list. */
  id?: string;
  /** An event area's page, which isn't in the regions list. */
  eventArea?: { id: string; environmentId: string };
  mice: number;
}

const pages = getLocations().flatMap((region) => region.locations);
const order = new Map(pages.map((location, index) => [location.name, index]));

/**
 * Where a group's mice live, by the game's own list for each location (the one location pages count): open areas first,
 * then most of the group, then game order. `unlisted` counts mice the game lists nowhere.
 */
export function groupLocations(mice: Mouse[]): { locations: GroupLocation[]; unlisted: number } {
  const ids = new Set(mice.map((mouse) => mouse.id));
  const listed = new Set<number>();
  const locations: GroupLocation[] = [];
  for (const region of miceRegions as MiceRegion[]) {
    const here = region.mouse_ids.filter((id) => ids.has(id));
    if (here.length === 0) continue;
    for (const id of here) listed.add(id);
    locations.push({
      name: region.name,
      id: pages.find((location) => location.name === region.name)?.id,
      eventArea: EVENT_AREAS.find((area) => area.miceRegion === region.name),
      mice: here.length,
    });
  }
  locations.sort(
    (a, b) =>
      Number(isOpenNow(b.name)) - Number(isOpenNow(a.name)) ||
      b.mice - a.mice ||
      (order.get(a.name) ?? 0) - (order.get(b.name) ?? 0) ||
      a.name.localeCompare(b.name),
  );
  return { locations, unlisted: ids.size - listed.size };
}

/** How many of the group's mice each power type is best against, most first. Mice every type hits equally don't count. */
export function groupWeaknesses(mice: Mouse[]): { type: string; mice: number }[] {
  return POWER_TYPES.map((type) => ({
    type,
    mice: mice.filter((mouse) => isWeakTo(mouse.effectivenesses, type)).length,
  }))
    .filter((entry) => entry.mice > 0)
    .sort((a, b) => b.mice - a.mice);
}

/** How many of the group's mice every power type hits equally (Glazy Mouse, most Indigenous Mice). */
export function evenlyHitMice(mice: Mouse[]): number {
  return mice.filter((mouse) => bestPowerTypes(mouse.effectivenesses).length === POWER_TYPES.length).length;
}
