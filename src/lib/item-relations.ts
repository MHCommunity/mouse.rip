import { EVENT_AREAS } from './event-locations';
import { getAllGameItems } from './game-data';
import { classificationLabel } from './item-classifications';
import { powerTypeLabel } from './power-types';
import { getLocationForEnvironment } from './site-data';
import type { GameItem, GameItemStats } from '@/types';
import { titleCase } from '@/utils';

let itemsByClassification: Map<string, GameItem[]> | null = null;
let skinTargets: Map<string, GameItem> | null = null;

/** All items, grouped by classification. Built once per build, not once per page. */
function itemsWithClassification(classification: string): GameItem[] {
  if (!itemsByClassification) {
    itemsByClassification = new Map();
    for (const item of getAllGameItems()) {
      const key = item.classification;
      const group = itemsByClassification.get(key);
      if (group) group.push(item);
      else itemsByClassification.set(key, [item]);
    }
  }
  return itemsByClassification.get(classification) ?? [];
}

/** How this item's power and luck rank among comparable items (same classification,
 *  and same power type for weapons). */
export function rankNote(item: GameItem, stats: GameItemStats): string | null {
  if (item.classification !== 'weapon' && item.classification !== 'base') return null;

  const peers = itemsWithClassification(item.classification).filter((peer) => {
    if (!peer.has_stats || typeof peer.has_stats !== 'object') return false;
    if (item.classification === 'weapon' && peer.has_stats.power_type !== stats.power_type) return false;
    return true;
  });

  const rank = (key: 'power' | 'luck') => {
    const value = stats[key] ?? 0;
    if (!value) return null;
    const higher = peers.filter((peer) => ((peer.has_stats as GameItemStats)[key] ?? 0) > value).length;
    return higher + 1;
  };

  const powerRank = rank('power');
  const luckRank = rank('luck');
  const parts = [powerRank ? `#${powerRank} by power` : null, luckRank ? `#${luckRank} by luck` : null].filter(Boolean);
  if (parts.length === 0) return null;

  const peerLabel =
    item.classification === 'weapon'
      ? `${stats.power_type ? `${powerTypeLabel(stats.power_type)} ` : ''}weapons`
      : 'bases';
  return `${parts.join(' and ')} of ${peers.length} ${peerLabel}`;
}

/**
 * Locations this item can be used in, linked to their pages when we have one. The `environment` field is set on few
 * items; a tag naming a location counts too, as it does for the location page's item list (getItemsForEnvironment).
 */
export function itemEnvironments(item: GameItem): { id: string | null; name: string }[] {
  // Event areas have pages of their own, outside the regions list.
  const page = (env: string) => {
    const area = EVENT_AREAS.find((entry) => entry.environmentId === env);
    return getLocationForEnvironment(env) ?? (area && { id: area.id, name: area.name });
  };
  const named = (item.environment ?? [])
    .filter((env) => !/^\d+$/.test(env))
    .map((env) => page(env) ?? { id: null, name: titleCase(env) });
  const tagged = (item.tags ?? []).flatMap((tag) => {
    const location = page(tag);
    return location ? [location] : [];
  });
  const seen = new Set<string>();
  return [...named, ...tagged].filter(({ name }) => !seen.has(name) && Boolean(seen.add(name)));
}

/** For a skin, the weapon it applies to (the item whose skin list contains it). */
export function skinTarget(item: GameItem): GameItem | undefined {
  if (!item.is_skin) return undefined;
  if (!skinTargets) {
    skinTargets = new Map();
    for (const peer of getAllGameItems()) {
      if (!peer.has_stats || typeof peer.has_stats !== 'object') continue;
      for (const skin of peer.has_stats.skins ?? []) {
        if (!skinTargets.has(skin)) skinTargets.set(skin, peer);
      }
    }
  }
  return skinTargets.get(item.type);
}

/** How many items of each classification carry each tag, for weighing a shared tag by how rare it is. */
const tagCounts = new Map<string, Map<string, number>>();
function tagCountsFor(classification: string): Map<string, number> {
  let counts = tagCounts.get(classification);
  if (!counts) {
    counts = new Map();
    for (const peer of itemsWithClassification(classification)) {
      for (const tag of new Set(peer.tags ?? [])) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    tagCounts.set(classification, counts);
  }
  return counts;
}

function statsOf(item: GameItem) {
  return item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : null;
}

/** "Other Tactical weapons" for a weapon, "Related bases" for the rest. */
export function relatedTitle(item: GameItem): string {
  const type = statsOf(item)?.power_type;
  return item.classification === 'weapon' && type
    ? `Other ${powerTypeLabel(type)} weapons`
    : `Related ${classificationLabel(item.classification).toLowerCase()}`;
}

/**
 * Items of the same classification that share the most telling tags with this one. A tag on more than a quarter of
 * them ("convertibles", "treasure_chests") says nothing; rarer shared tags count for more.
 */
export function relatedItems(item: GameItem): GameItem[] {
  const peers = itemsWithClassification(item.classification);
  // A weapon's nearest match is another of its power type at about the same power.
  const stats = statsOf(item);
  if (item.classification === 'weapon' && stats?.power_type && stats.power) {
    const power = stats.power;
    return peers
      .filter((peer) => peer.id !== item.id && !peer.is_skin && statsOf(peer)?.power_type === stats.power_type)
      .map((peer) => ({ peer, gap: Math.abs((statsOf(peer)?.power ?? 0) - power) }))
      .sort((a, b) => a.gap - b.gap || a.peer.name.localeCompare(b.peer.name))
      .slice(0, 8)
      .map(({ peer }) => peer);
  }
  const counts = tagCountsFor(item.classification);
  const weights = new Map<string, number>();
  for (const tag of new Set(item.tags ?? [])) {
    const count = counts.get(tag) ?? 0;
    if (tag === item.classification || count < 2 || count > peers.length / 4) continue;
    weights.set(tag, Math.log(peers.length / count));
  }
  if (weights.size === 0) return [];

  return peers
    .filter((peer) => peer.id !== item.id)
    .map((peer) => ({
      peer,
      score: [...new Set(peer.tags ?? [])].reduce((sum, tag) => sum + (weights.get(tag) ?? 0), 0),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.peer.name.localeCompare(b.peer.name))
    .slice(0, 8)
    .map(({ peer }) => peer);
}
