import 'server-only';

import type { Recipe } from '@/lib/crafting';
import { getGameItemBySlug } from '@/lib/game-data';
import { getItemSources, shopLink } from '@/lib/item-sources';
import { cheeseSlug } from '@/lib/location-details';
import environments from '@/data/generated/environments.json';
import regions from '@/data/locations.json';

type Sources = ReturnType<typeof getItemSources>;
type Listing = Sources['shops'][number];

/** Shops named for a cheese before the rest are counted as "more". */
const SHOPS_SHOWN = 3;
/** Recipes and potions shown per cheese; the item page has the rest. */
const WAYS_SHOWN = 2;

export interface CheeseWays {
  cheese: { type: string; name: string };
  /** The listing in this location's own shop. */
  here?: Listing;
  /** Other shops that sell it at the most common price, when this location's doesn't, nearby ones first. */
  shops: (Listing & { href?: string })[];
  /** Shops at that price beyond the ones named. */
  otherShops: number;
  recipes: Recipe[];
  potions: Sources['madeWithPotion'];
}

/** The names of the locations in the same region as an environment, itself included. */
function regionNames(environmentId: string): Set<string> {
  const name = environments.find((environment) => environment.id === environmentId)?.name;
  const region = regions.find((entry) => entry.locations.some((location) => location.name === name));
  return new Set(region?.locations.map((location) => location.name) ?? []);
}

/** The shops that sell an item at the price most of them charge: those in `nearby` first, then by name. */
export function commonPriceShops<T extends Pick<Listing, 'shop' | 'gold_cost' | 'item_costs' | 'requirements'>>(
  rows: T[],
  nearby: ReadonlySet<string> = new Set(),
): T[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.gold_cost, row.item_costs, row.requirements]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const [top] = [...groups.values()].sort((a, b) => b.length - a.length || a[0].gold_cost - b[0].gold_cost);
  return (top ?? []).toSorted(
    (a, b) => Number(nearby.has(b.shop)) - Number(nearby.has(a.shop)) || a.shop.localeCompare(b.shop),
  );
}

/**
 * How to buy or make each cheese a location recommends, in the order given. `shopId` is the location's shop, so a
 * cheese sold right there says so instead of listing other shops.
 */
export function cheeseWays(cheeses: (string | null)[], shopId: string): CheeseWays[] {
  const seen = new Set<string>();
  const nearby = regionNames(shopId);
  return cheeses.flatMap((name) => {
    const slug = name === null ? undefined : cheeseSlug(name);
    const type = slug?.replaceAll('-', '_');
    if (!name || !type || seen.has(type)) return [];
    seen.add(type);
    const sources = getItemSources(type);
    const here = sources.shops.find((row) => row.location === shopId);
    const common = here ? [] : commonPriceShops(sources.shops, nearby);
    const cheeseName = getGameItemBySlug(slug!)?.name ?? name;
    return [
      {
        cheese: { type, name: cheeseName },
        here,
        shops: common.slice(0, SHOPS_SHOWN).map((row) => ({ ...row, href: shopLink(row.shop) })),
        otherShops: Math.max(0, common.length - SHOPS_SHOWN),
        recipes: sources.recipes.slice(0, WAYS_SHOWN),
        potions: sources.madeWithPotion.slice(0, WAYS_SHOWN),
      },
    ];
  });
}
