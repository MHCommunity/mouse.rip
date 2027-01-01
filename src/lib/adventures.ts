import records from '@/data/adventures.json';
import titles from '@/data/generated/titles.json';
import locations from '@/data/generated/environments.json';
import events from '@/data/generated/environments-events.json';
import lookup from '@/data/generated/name-lookup.json';
import { WISDOM_BY_TITLE } from './titles';
import { EVENT_AREAS } from './event-locations';
import type { GameItem } from '@/types';

const ranks = new Map(titles.map((rank) => [rank.id, rank]));
const byTitle = new Map(
  titles.flatMap((rank) =>
    [rank.name, rank.name_male, rank.name_female].map((name) => [name + ' Title', rank] as const),
  ),
);
const byType = new Map<string, { areas: string[]; mice?: { type: string; name: string }[] }>(Object.entries(records));
const slugs: Record<string, string> = lookup.location;
// Event areas have pages of their own, outside the regions list.
const eventPages = new Map(EVENT_AREAS.map((area) => [area.environmentId, area.id]));
const areas = new Map(
  [...locations, ...events].map(({ id, name }) => [
    id,
    { id, name, slug: slugs[name.toLowerCase()] ?? eventPages.get(id) ?? '' },
  ]),
);
areas.set('special_event_location', { id: 'special_event_location', name: 'Event area', slug: '' });

export function titleAchievement(item: GameItem) {
  if (item.classification !== 'achievement') return;
  const rank = byTitle.get(item.name);
  if (!rank || !item.description?.includes('Obtain the rank of ' + item.name.replace(/ Title$/, ''))) return;
  const wisdom = WISDOM_BY_TITLE[rank.id];
  if (wisdom !== undefined) return { rank, wisdom };
}

export function adventure(item: GameItem) {
  if (item.classification !== 'adventure' || !item.required_title) return;
  const rank = ranks.get(item.required_title);
  if (!rank) return;
  const record = byType.get(item.type);
  // The item feed has shipped array indices in place of area IDs. Prefer
  // real IDs as soon as the feed supplies them. Never interpret an index as an ID.
  const keys = item.environment ?? [];
  const indexed = keys.length > 0 && keys.every((value, index) => value === String(index));
  const ids = indexed && record?.areas.length === keys.length ? record.areas : keys;
  const places = ids.map((id) => areas.get(id)).filter((area) => area !== undefined);
  if (!places.length || places.length !== ids.length) return;
  const archived = item.status === 'removed' || item.status === 'inactive';
  const year = item.type.match(/_(20\d\d)(?:_|$)/)?.[1];
  return { item, rank, places, archived, year, mice: record?.mice ?? [] };
}
export type Adventure = NonNullable<ReturnType<typeof adventure>>;

export function adventures(items: GameItem[]) {
  return items
    .map(adventure)
    .filter((a) => a !== undefined)
    .sort(
      (a, b) =>
        Number(a.archived) - Number(b.archived) ||
        (a.archived ? Number(b.year ?? 0) - Number(a.year ?? 0) : a.rank.order - b.rank.order) ||
        a.item.name.localeCompare(b.item.name),
    );
}
