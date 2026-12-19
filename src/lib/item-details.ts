import 'server-only';
import type { GameItem } from '@/types';
import { cheeseHunts } from './cheese-hunts';
import { getConvertibleContents, getMapRelationsForItem, getPackRewards } from './game-data';
import { pastBaitHunts } from './past-sources';
import { openingEffects } from './item-records';
import { researchEnvelopes } from './research-assignments';

/** Keep the same evidence and fallback order on the item page and in Markdown. */
export function itemDetails(item: GameItem) {
  const { id, type, classification } = item;
  const hunts = classification === 'bait' ? cheeseHunts(type) : [];
  const pastHunts = hunts.length ? undefined : pastBaitHunts.get(type);
  const mapRelations = getMapRelationsForItem(id);
  const opensMap = mapRelations.some((row) => row.scrollCase.id === id);
  const isConvertible = classification === 'convertible';
  const contents = isConvertible ? getConvertibleContents(id) : [];
  const fallback = isConvertible && !opensMap && !contents.length;
  const effect = fallback ? openingEffects[type] : undefined;
  const packRewards = fallback && !effect && !researchEnvelopes.has(type) ? getPackRewards(id) : [];
  return { hunts, pastHunts, mapRelations, opensMap, isConvertible, contents, effect, packRewards };
}
