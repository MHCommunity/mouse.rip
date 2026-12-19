import 'server-only';
import { shopLink, getItemSources, partText, listings } from '@/lib/item-sources';
import { getAllGameItems, getItemDrops, getConvertiblesContaining, itemSlugForId } from '@/lib/game-data';
import { type Part, itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { formatCount, formatNumber } from '@/utils';
import type { Entry } from './directory';

/** The currencies page sends the first 24 entries. Search and Show more load the full directory. */
export const PAGE_SIZE = 24;

export function sellers(type: string) {
  const { shops, store } = getItemSources(type);
  return [
    ...shops.map((row) => ({
      name: row.shop + ': ' + row.price + row.requirement,
      href: shopLink(row.shop),
    })),
    ...store.map((row) => ({ name: 'MouseHunt Store listing (paid): ' + row.name, href: itemPath(type) + '#obtain' })),
  ];
}
export function recipeLinks(type: string) {
  const { recipes, madeWithPotion, smashedFrom } = getItemSources(type);
  const potionLinks = [
    ...new Map(
      madeWithPotion.map(({ potion }) => [
        potion.type,
        { name: 'Use ' + potion.name, href: itemPath(potion.type) + '#uses' },
      ]),
    ).values(),
  ];
  return [
    ...potionLinks,
    ...smashedFrom.map((row) => ({
      name: 'Smash ' + row.name + ' for ' + formatNumber(row.quantity),
      href: itemPath(row.type) + '#uses',
    })),
    ...recipes.map((recipe) => ({
      name: 'Craft ' + recipe.quantity + ' with ' + partText(recipe.ingredients),
      href: '/reference/crafting?item=' + recipe.type,
    })),
  ];
}
export function sources(id: number) {
  const drops = getItemDrops(id)
    .slice(0, 4)
    .map((item) => ({
      name: item.mouse_name + ' in ' + item.locations.slice(0, 2).join(' or '),
      href: '/mice/' + item.mouse_slug,
    }));
  const contents = getConvertiblesContaining(id)
    .slice(0, 3)
    .map((item) => ({
      name: 'Open ' + item.name,
      href: item.id && itemSlugForId(item.id) ? '/items/' + itemSlugForId(item.id) : undefined,
    }));
  return [...drops, ...contents];
}

export function currencyEntries(): Entry[] {
  const costs = new Map<string, Part>();
  for (const listing of listings) for (const part of listing.item_costs) costs.set(part.type, part);
  const entries = [...costs.values()]
    .map((part) => {
      const trades = listings.filter((item) => item.item_costs.some((cost) => cost.type === part.type));
      const shops = [...new Set(trades.map((row) => row.shop))];
      const item = getAllGameItems().find((i) => i.type === part.type);
      return {
        name: part.name,
        href: item ? itemPath(part.type) : undefined,
        image: item ? itemImageUrl(part.type) : undefined,
        detail:
          'Spend in ' +
          shops.slice(0, 2).join(' or ') +
          (shops.length > 2 ? ' and ' + formatCount(shops.length - 2, 'more location') : ''),
        more: 'What it buys (' + trades.length + ')',
        links: trades.map((row) => ({
          name: row.shop + ': ' + row.name + ' for ' + row.price + row.requirement,
          href: itemSlugForId(row.id) ? itemPath(row.type) : undefined,
        })),
        count: trades.length,
      };
    })
    .sort((a, b) => b.count - a.count);
  return entries;
}
