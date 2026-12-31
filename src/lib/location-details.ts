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

/**
 * Every mouse the game lists for this location, grouped by the cheese that
 * attracts each one best here. Common cheeses come first, then groups by size,
 * then mice with no attraction data.
 */
export function getLocationMiceByCheese(locationName: string): { groups: CheeseGroup[]; total: number } {
  const mice = getMiceForRegionName(locationName);
  return { groups: miceByCheese(mice, locationName), total: mice.length };
}

export function miceByCheese(roster: Mouse[], locationName: string): CheeseGroup[] {
  const mice = roster.map<LocationMouse>((mouse) => ({
    mouse,
    slug: mouseSlug(mouse.type),
    best: bestAttractionRow(getMouseAttraction(mouse.id, locationName)),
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

  return groups;
}

// A single count of mouse weaknesses can point to the wrong trap for the current phase.
// Keep each route short here. The corresponding area guide covers upgrades and alternatives.
export const huntAdvice = new Map([
  [
    'fort-rox',
    'By day, use Law for the 50 Meteorite Pieces to build the wall. Defend with Crescent or Moon Cheese. Try Shadow at Twilight and Midnight, then Arcane from Pitch on. ACRONYM can cover the whole night. At Dawn, stay on Arcane for Dawn Dust.',
  ],
  [
    'queso-river',
    'Use Law with Brie, Gouda or SUPER|brie+ to pump Bland Queso. Take it to the Prickly Plains for Spice Leaves.',
  ],
  ['prickly-plains', 'Use Arcane with Bland Queso for Mild Spice Leaves. Work up to Flamin’ Queso for Inferna.'],
  ['cantera-quarry', 'Use Shadow with queso for Nachore. Spend it on the pump at Queso River.'],
  [
    'queso-geyser',
    'Use Draconic and build larger corks as you go. Save Wildfire Queso for Kalor’ignis during an Epic eruption.',
  ],
  [
    'bristle-woods-rift',
    'Use Rift with Runic String Cheese in Timewarp for the Ancient Hourglass. Collect Time Sand before entering the Acolyte Chamber. Charge the Obelisk, then drain the Acolyte’s sand.',
  ],
  [
    'furoma-rift',
    'Use Rift with Brie String Cheese in the Training Grounds for Enerchi. Charge the Combat Droid, then hunt Students in the Pagoda for Battery Fragments.',
  ],
  [
    'valour-rift',
    'Use a Rift trap and String Cheese outside for Gauntlet Elixir. Climb with Gauntlet String Cheese. Turn on Ultimate Umbra for the Total Eclipse.',
  ],
  [
    'moussu-picchu',
    'Use Arcane with Windy Cheese and Shadow with Rainy Cheese. Switch to Draconic with Dragonvine Cheese to raise both meters. Reach 100% on both for Ful’Mina.',
  ],
  [
    'floating-islands',
    'Collect Cloud Curd at the Launch Pad for Cloud Cheesecake. Match your trap to the island’s power type. For a Warden, pick an island with its shrine.',
  ],
  [
    'bountiful-beanstalk',
    'Use Physical with Gouda or SUPER|brie+ on the Beanstalk. Plant a Short Vine for the Dungeon. In the Castle, the giant appears on hunt 20 of the chase and stays until caught.',
  ],
]);

/** A resource tagged to more locations than this is general advice, not about this place. */
const MAX_LOCAL_LOCATIONS = 10;

/**
 * Only guides and tools written for this location. Site-wide ones, and broad ones like the Essentials guide that's
 * tagged to every early location, are on /guides and /tools. A location the catch rate tools know gets its on-site
 * calculator beside the hunt advice.
 */
export function localResourcesFor(locationId: string, hasCatchRateLocation: boolean) {
  const resources = getResourcesForLocation(locationId);
  const isLocal = (resource: (typeof resources)[number]) =>
    !resource.locations?.includes('all') && (resource.locations?.length ?? 0) <= MAX_LOCAL_LOCATIONS;
  // The pump calculator budgets Nachore, not eruptions. Keep it in the Geyser’s related tools.
  const localTool =
    hasCatchRateLocation && locationId !== 'queso-geyser'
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
