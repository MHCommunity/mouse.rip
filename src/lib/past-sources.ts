import records from '@/data/past-sources.json';
import sightings from '@/data/archive-sightings.json';
import samples from '@/data/past-bait-hunts.json';

/** The recurring events a past source can belong to. `other` covers one-off promotions and shop offers. */
export const PAST_SOURCE_EVENTS = [
  'great_winter_hunt',
  'new_year',
  'lunar_new_year',
  'valentines',
  'spring_egg_hunt',
  'birthday',
  'halloween',
  'kings_giveaway',
  'ronza',
  'other',
] as const;

export type PastSourceEvent = (typeof PAST_SOURCE_EVENTS)[number];

export type PastSource = (typeof records)[number] & { event?: PastSourceEvent; year?: number };

const all = records as PastSource[];

// Records without a link come directly from that edition's in-game description.
export const pastSources = new Map(all.flatMap((record) => record.items.map((type) => [type, record] as const)));

/** Every past source for one event, oldest year first. Records with no year come last. */
export function pastSourcesForEvent(event: PastSourceEvent): PastSource[] {
  return all.filter((record) => record.event === event).toSorted((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));
}

/** The event and year an item came from, when its past source records them. */
export function pastSourceEvent(type: string): { event: PastSourceEvent; year?: number } | undefined {
  const record = pastSources.get(type);
  return record?.event ? { event: record.event, year: record.year } : undefined;
}

/** The link text for a past source's URL. */
export function pastSourceLabel(url: string): string {
  const host = new URL(url).hostname;
  if (host === 'www.mousehuntgame.com') return 'Game announcement';
  if (host === 'mhwiki.hitgrab.com') return 'MHWiki';
  if (host === 'dbgames.info') return 'Shop listing';
  return 'Hunter’s guide';
}

export const archiveSightings = new Map(Object.entries(sightings));
export const pastBaitHunts = new Map(Object.entries(samples));
