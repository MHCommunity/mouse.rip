import 'server-only';
import { baitNotes } from '@/lib/bait-notes';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { cheeseHunts } from '@/lib/cheese-hunts';
import { historicalSources } from '@/lib/item-records';
import { shopLink, getItemSources, partText, listings } from '@/lib/item-sources';
import { getAllGameItems, getItemDrops, getConvertiblesContaining, itemSlugForId } from '@/lib/game-data';
import { type Part, itemPath } from '@/lib/crafting';
import { itemImageUrl } from '@/lib/image-urls';
import { formatCount, formatNumber, cleanDescription } from '@/utils';
import { isOpenNow } from '@/lib/event-locations';
import type { Entry } from './directory';

/**
 * The entries of the two longest reference directories. The page carries the first PAGE_SIZE of each; the browser
 * fetches the rest from src/app/data when the list is searched or extended, so a visit doesn't download every shop
 * and trade to show 24 of them.
 */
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
/** One line on the usual way to get an item: "Sold in 42 shops for 600 gold", "Crafted from …", "Dropped by 3 mice". */
export function obtainSummary(type: string, id?: number): string | undefined {
  const { shops, recipes, madeWithPotion, smashedFrom, store } = getItemSources(type);
  // getItemSources keeps a closed event shop only when no open shop sells it. Even then, a recipe or a drop is
  // the better answer, so that shop is the last resort.
  const eventOnly = shops.length > 0 && shops.every((row) => !isOpenNow(row.shop));
  if (shops.length && !eventOnly) {
    const prices = new Map<string, number>();
    for (const row of shops) prices.set(row.price, (prices.get(row.price) ?? 0) + 1);
    const [common] = [...prices.entries()].sort((a, b) => b[1] - a[1]);
    if (shops.length === 1) return 'Sold in ' + shops[0].shop + ' for ' + shops[0].price;
    return (
      'Sold in ' +
      formatCount(shops.length, 'shop') +
      (prices.size === 1 ? ' for ' + common[0] : ', most for ' + common[0])
    );
  }
  if (recipes.length) return 'Crafted from ' + partText(recipes[0].ingredients);
  const drops = id === undefined ? [] : getItemDrops(id);
  if (drops.length) return 'Dropped by ' + formatCount(drops.length, 'mouse', 'mice');
  const chests = id === undefined ? [] : getConvertiblesContaining(id);
  if (chests.length)
    return chests.length === 1
      ? 'Found in ' + chests[0].name
      : 'Found in ' + formatCount(chests.length, 'chest or pack', 'chests and packs');
  if (madeWithPotion.length) return 'Made with ' + madeWithPotion[0].potion.name;
  if (smashedFrom.length) return 'Smash ' + smashedFrom[0].name;
  if (store.length) return 'MouseHunt Store (paid)';
  if (eventOnly) return 'Sold in ' + shops[0].shop + ' during its event';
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

export function cheeseEntries(): Entry[] {
  const entries = getAllGameItems()
    .filter((item) => item.classification === 'bait')
    .map((item) => {
      const hunts = cheeseHunts(item.type).map(({ name, href, mice }) => ({
        name: name + ': ' + mice.join(', '),
        href,
      }));
      const obtain = [...recipeLinks(item.type), ...sellers(item.type), ...sources(item.id)];
      return {
        name: item.name,
        href: itemPath(item.type),
        image: itemImageUrl(item.type),
        text:
          obtainSummary(item.type, item.id) ??
          (item.obtain_hint ? cleanDescription(item.obtain_hint) : historicalSources[item.type]) ??
          'No shop, recipe, or drop recorded.',
        detail: hunts.length
          ? 'Hunted in ' + formatCount(hunts.length, 'location')
          : (baitNotes[item.type] ?? 'No attraction sample.'),
        more: 'Sources and mice',
        sections: [
          { title: 'Where to get it', links: obtain },
          { title: 'Where to hunt with it', links: hunts },
        ],
        count: hunts.length,
      };
    })
    .sort((a, b) => compareCheeseOrder(a.name, b.name) || b.count - a.count || a.name.localeCompare(b.name));
  return entries;
}
