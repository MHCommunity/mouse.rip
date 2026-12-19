import 'server-only';

import type { GameItem } from '@/types';
import { adventure, titleAchievement } from './adventures';
import { getConvertibleContents, getConvertiblesContaining, getItemDrops, getMapRelationsForItem } from './game-data';
import { historicalSources, pastMapSource } from './item-records';
import { getItemSources } from './item-sources';
import { archiveSightings, pastSources } from './past-sources';
import { researchEnvelopes, researchQuests } from './research-assignments';
import { springEggs } from './spring-eggs';
import { cleanDescription } from '@/utils';

/** With the page's own labels and links, a description this long makes a page of about 90 words. */
const MIN_DESCRIPTION_WORDS = 40;

/**
 * Whether an item's page is worth a place in search results. The page is built from the same records checked here:
 * with none of them, and a short description from the game, it is under about 90 words, so it stays out of the
 * index and the sitemap while still being reachable from the site.
 */
export function itemPageIndexable(item: GameItem): boolean {
  if (
    cleanDescription(item.description ?? '')
      .split(/\s+/)
      .filter(Boolean).length >= MIN_DESCRIPTION_WORDS
  )
    return true;
  if (item.has_stats && typeof item.has_stats === 'object') return true;
  if (adventure(item) || titleAchievement(item) || springEggs.has(item.type)) return true;
  if (item.classification === 'convertible' && getConvertibleContents(item.id).length) return true;
  if (getItemDrops(item.id).length || getConvertiblesContaining(item.id).length) return true;
  if (getMapRelationsForItem(item.id).length) return true;
  if (pastSources.has(item.type) || archiveSightings.has(item.type)) return true;
  if (item.obtain_hint || historicalSources[item.type] || pastMapSource(item)) return true;
  if (researchQuests.has(item.type) || researchEnvelopes.has(item.type)) return true;
  const sources = getItemSources(item.type);
  return Boolean(
    sources.shops.length ||
    sources.recipes.length ||
    sources.ingredientFor.length ||
    sources.store.length ||
    sources.trades.length ||
    sources.madeWithPotion.length ||
    sources.smashedFrom.length ||
    sources.parts.length,
  );
}
