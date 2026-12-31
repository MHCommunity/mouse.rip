import 'server-only';

import { cheeseHunts } from './cheese-hunts';
import { compareCheeseNames } from './cheese-order';
import { getAllGameItems, itemSlug } from './game-data';
import { getItemSources, shopLink } from './item-sources';
import { itemDisplayName } from './item-classifications';
import {
  cheapestListing,
  freshness,
  type BaitRow,
  type GearKind,
  type GearRow,
  type GearSource,
  type ShopCell,
} from './item-table';
import { getTitles } from './site-data';
import { formatNumber } from '@/utils';
import type { GameItem } from '@/types';

type Sources = ReturnType<typeof getItemSources>;
type Listing = Sources['shops'][number];

/** The titles a rank filter offers, lowest first. */
export function rankTitles(): { id: string; name: string; order: number }[] {
  return getTitles().map(({ id, name, order }) => ({ id, name, order }));
}

/** "3,000 gold + 2 × Rift Circuitry". */
function priceText(listing: Listing): string {
  const parts = [
    listing.gold_cost > 0 ? formatNumber(listing.gold_cost) + ' gold' : '',
    ...listing.item_costs.map((part) => formatNumber(part.quantity) + ' × ' + part.name),
  ].filter(Boolean);
  return parts.join(' + ') || 'No listed cost';
}

/** The shop a row shows, with a count of the others that sell it for the same price. */
function shopPrice(type: string, listings: Listing[]): Pick<GearRow, 'price' | 'priceText' | 'shop'> {
  const best = cheapestListing(listings);
  if (!best) return { price: null, priceText: '', shop: null };
  const key = (row: Listing) => JSON.stringify([row.gold_cost, row.item_costs, row.requirements]);
  const same = new Set(listings.filter((row) => key(row) === key(best)).map((row) => row.shop));
  // The location page marks each listing, so the link lands on it.
  const page = shopLink(best.shop);
  const shop: ShopCell = { name: best.shop, others: same.size - 1, ...(page && { href: page + '#shop-' + type }) };
  return { price: best.gold_cost > 0 ? best.gold_cost : null, priceText: priceText(best), shop };
}

function sourcesOf(sources: Sources): GearSource[] {
  const found: GearSource[] = [];
  if (sources.shops.length) found.push('shop');
  if (sources.recipes.length) found.push('recipe');
  if (sources.madeWithPotion.length) found.push('potion');
  if (sources.store.length) found.push('store');
  return found.length ? found : ['other'];
}

function stats(item: GameItem) {
  return item.has_stats && typeof item.has_stats === 'object' ? item.has_stats : {};
}

/** One row per weapon, base, or charm, with the stats the game lists and where to get it. */
export function gearRows(kind: GearKind): GearRow[] {
  const ranks = new Map(getTitles().map((title) => [title.id, title.order]));
  return getAllGameItems()
    .filter((item) => item.classification === kind)
    .map((item): GearRow => {
      const s = stats(item);
      const sources = getItemSources(item.type);
      return {
        slug: itemSlug(item.type),
        name: itemDisplayName(item),
        powerType: kind === 'weapon' ? (s.power_type ?? '') : '',
        power: s.power ?? 0,
        // The game gives these as fractions (0.15 for 15%).
        bonus: Math.round((s.power_bonus ?? 0) * 1000) / 10,
        attraction: Math.round((s.attraction_bonus ?? 0) * 1000) / 10,
        luck: s.luck ?? 0,
        freshness: s.has_cheese_effect ? freshness(s.cheese_effect) : 0,
        rank: (s.min_title && ranks.get(s.min_title)) || 0,
        limited: Boolean(item.is_limited_edition),
        sources: sourcesOf(sources),
        ...shopPrice(item.type, sources.shops),
        recipe: sources.recipes[0]?.type ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** One row per bait, in the site's cheese order, with its price, recipes, and the locations hunters use it in. */
export function baitRows(): BaitRow[] {
  return getAllGameItems()
    .filter((item) => item.classification === 'bait')
    .sort(compareCheeseNames)
    .map((item, order): BaitRow => {
      const sources = getItemSources(item.type);
      const { price, priceText, shop } = shopPrice(item.type, sources.shops);
      return {
        slug: itemSlug(item.type),
        name: itemDisplayName(item),
        order,
        price,
        priceText,
        shop,
        recipes: sources.recipes.map(({ type, name }) => ({ type, name })),
        potion: sources.madeWithPotion.length > 0,
        tradable: Boolean(item.is_tradable),
        locations: cheeseHunts(item.type),
      };
    });
}
