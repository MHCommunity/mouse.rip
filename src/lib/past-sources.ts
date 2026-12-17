import records from '@/data/past-sources.json';
import sightings from '@/data/archive-sightings.json';
import samples from '@/data/past-bait-hunts.json';

// Records without a link come directly from that edition's in-game description.
export const pastSources = new Map(records.flatMap((record) => record.items.map((type) => [type, record] as const)));

export const archiveSightings = new Map(Object.entries(sightings));
export const pastBaitHunts = new Map(Object.entries(samples));
