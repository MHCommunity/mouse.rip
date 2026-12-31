import environments from '@/data/generated/environments.json';
import titles from '@/data/generated/titles.json';
import guideAnchors from '@/data/guide-anchors.json';
import locations from '@/data/locations.json';
import resources from '@/data/resources.json';
import type { Resource } from '@/types';

/** A rank as the Titles page names it, such as "Baron/Baroness" for `baron_baroness`. */
export interface Rank {
  id: string;
  name: string;
}

/** A location on this site, by its route id. */
export interface RankLocation {
  id: string;
  name: string;
  /** The game's way of naming it in a sentence, such as "the Meadow" or "Fort Rox". */
  article: string;
}

export interface RankUnlocks {
  rank: Rank;
  /** Locations this rank opens, in the game's travel order. */
  locations: RankLocation[];
  /** Locations open at this rank, counting every lower rank's. */
  open: number;
  /** Every other perk: crafting slots from the game's data and the rest written by hand. */
  perks: string[];
}

const ESSENTIALS_GUIDE = 'https://guide.mouse.rip/guide/';

/**
 * The game lists the Toxic Spill under the rank that clears its last contamination level. Hunters can travel there
 * from Hero, which is the rank its own description gives the first level to.
 */
const RANK_OVERRIDES: Record<string, string> = { pollution_outbreak: 'hero' };

/** What a rank unlocks that the game's data doesn't say in a form the site can use, keyed by rank id. */
const HAND_PERKS: Record<string, string[]> = {
  novice: ['Your starting title'],
  journeyman: ['Use Charms by visiting the Charm Shoppe in the Mountain'],
  legendary: ['Open Scavenger Hunt Scrolls'],
  hero: ['Hunt in the Toxic Spill at its Hero level'],
  knight: ['Hunt in the Toxic Spill at its Knight level'],
  lord_lady: ['Hunt in the Toxic Spill at its Lord/Lady level'],
  baron_baroness: [
    'Hunt in the Toxic Spill at its Baron/Baroness level',
    'Charge your Tower Amplifier to 160% when hunting in the Seasonal Garden',
  ],
  count_countess: [
    'Hunt in the Toxic Spill at its Count/Countess level',
    'Charge your Tower Amplifier to 175% when hunting in the Seasonal Garden',
  ],
  duke_dutchess: ['Hunt in the Toxic Spill at its Duke/Duchess level'],
  grand_duke: ['Hunt in the Toxic Spill at its Grand Duke/Grand Duchess level'],
  archduke_archduchess: ['Hunt in the Toxic Spill at its Archduke/Archduchess level'],
};

const ranks = [...titles].sort((a, b) => a.order - b.order);
const rankById = new Map(ranks.map((rank) => [rank.id, { id: rank.id, name: rank.name }]));
const environmentByName = new Map(environments.map((environment) => [environment.name, environment]));
const siteLocations = locations.flatMap((region) => region.locations);

/** The environment's rank id, after the overrides above. */
function rankIdFor(environment: { id: string; title?: string }): string | undefined {
  return RANK_OVERRIDES[environment.id] ?? environment.title;
}

/** The rank a hunter needs to travel to a location, by its route id (`fort-rox`). */
export function locationRank(locationId: string): Rank | undefined {
  const location = siteLocations.find((entry) => entry.id === locationId);
  const environment = location && environmentByName.get(location.name);
  const id = environment && rankIdFor(environment);
  return id ? rankById.get(id) : undefined;
}

/** Where a rank's entry is on the Titles page. */
export function rankHref(rankId: string): string {
  return '/titles#' + rankId;
}

/** Each rank with the locations it opens, the running count of open locations, and its other perks. */
export function rankUnlocks(): RankUnlocks[] {
  const byRank = new Map<string, RankLocation[]>();
  // environments.json is in the game's travel order, so each rank's list reads the way the travel map does.
  for (const environment of environments) {
    const location = siteLocations.find((entry) => entry.name === environment.name);
    const rankId = rankIdFor(environment);
    if (!location || !rankId) continue;
    const list = byRank.get(rankId) ?? [];
    list.push({ id: location.id, name: location.name, article: environment.article ?? location.name });
    byRank.set(rankId, list);
  }
  let open = 0;
  let slots = 0;
  return ranks.map((rank) => {
    const opened = byRank.get(rank.id) ?? [];
    open += opened.length;
    const perks = [...(HAND_PERKS[rank.id] ?? [])];
    if (rank.crafting_slots > slots) perks.push(`Combine ${rank.crafting_slots} items while crafting`);
    slots = Math.max(slots, rank.crafting_slots);
    return { rank: { id: rank.id, name: rank.name }, locations: opened, open, perks };
  });
}

/** Every location the site has a page for, for "29 of 70 locations". */
export const LOCATION_COUNT = siteLocations.length;

/**
 * The items that let a hunter travel to an environment: its map pieces, such as the Fort Rox Battle Summons. Takes
 * the item list so pages pass the catalog they already loaded.
 */
export function travelItems<T extends { classification: string; environment?: string[] }>(
  environmentId: string,
  items: readonly T[],
): T[] {
  return items.filter((item) => item.classification === 'map_piece' && item.environment?.includes(environmentId));
}

/** A URL slug of a name: "Journeyman/Journeywoman" is "journeyman-journeywoman". */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The locations the Essentials guide has a section for, as its entry in resources.json lists them. */
const guideLocations = new Set(
  (resources as Resource[]).find((resource) => resource.id === 'mousehunt-essentials-guide')?.locations ?? [],
);
const guideExceptions: Record<string, { chapter?: string; anchor?: string }> = guideAnchors;

/**
 * The section of the MouseHunt Essentials Guide on guide.mouse.rip about a location. Each rank has a chapter named
 * after it, and each location in it a heading with the location's slug as its id. guide-anchors.json lists the
 * locations that are in another rank's chapter or under another heading.
 */
export function essentialsGuideLink(locationId: string): { url: string; chapter: Rank } | undefined {
  const exception = guideExceptions[locationId];
  if (!exception && !guideLocations.has(locationId)) return undefined;
  const chapter = exception?.chapter ? rankById.get(exception.chapter) : locationRank(locationId);
  if (!chapter) return undefined;
  return { url: `${ESSENTIALS_GUIDE}${slugify(chapter.name)}#${exception?.anchor ?? locationId}`, chapter };
}

/**
 * The Essentials guide's section on a location as an entry for the location's guide list. The guide's own entry in
 * resources.json is tagged to 40 locations, so the location pages leave it out as general advice; this links
 * straight to the part about the one place.
 */
export function essentialsGuideResource(locationId: string): Resource | undefined {
  const link = essentialsGuideLink(locationId);
  const location = siteLocations.find((entry) => entry.id === locationId);
  if (!link || !location) return undefined;
  const article = environmentByName.get(location.name)?.article ?? location.name;
  return {
    id: 'mousehunt-essentials-guide-' + locationId,
    name: 'MouseHunt Essentials Guide',
    description: `Read about ${article} in the ${link.chapter.name} chapter.`,
    url: link.url,
    source: 'guide.mouse.rip',
    category: 'guide',
  };
}
