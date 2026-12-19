import 'server-only';
import abbreviations from '@/data/generated/item-abbreviations.json';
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

export function glossaryEntries() {
  const terms = [
    [
      'AR',
      'Attraction rate',
      'How often a hunt attracts a mouse. In a mouse list it means how often that particular mouse visits.',
    ],
    ['CR', 'Catch rate', 'The share of encounters that end in a catch.'],
    ['CRE', 'Catch rate estimator', 'Estimates catches for your chosen location, cheese, and gear.'],
    ['FTA', 'Failure to attract', 'A hunt where no mouse visits your trap.'],
    ['FTC', 'Failure to catch', 'A mouse visits your trap and escapes.'],
    ['Minluck', 'Minimum luck', 'The luck threshold for a guaranteed catch on an encounter in the standard model.'],
    ['LGS', 'Lucky Golden Shield', 'Adds 7 luck to your setup.'],
    ['MHCT', 'MouseHunt Community Tools', 'Hunt records contributed by players.'],
    ['MHI', 'MouseHunt Improved', 'A browser extension for MouseHunt.'],
    ['LE', 'Limited edition', 'Equipment or items released for a limited time.'],
    ['SB+', 'SUPER|brie+', 'A cheese hunters also use in trades.'],
    ['BWR', 'Bristle Woods Rift', 'The rift with the Acolyte Chamber.'],
    ['FI', 'Floating Islands', 'The region with island tiles, wardens, and paragons.'],
    ['FRift', 'Furoma Rift', 'The rift where batteries power your trap.'],
    ['GWH', 'Great Winter Hunt', 'A seasonal winter event.'],
    ['MoPi', 'Moussu Picchu', 'The mountain where hunters build up wind and rain.'],
    ['VRift', 'Valour Rift', 'The rift with the Tower of Valour.'],
  ];
  const entries: (Entry & { text: string })[] = terms.map(([name, text, detail]) => ({
    name,
    text,
    detail,
    group: 'Hunting terms',
  }));
  // The alias list also feeds search, where a word such as "charm" or "funnel" is a tag on several items. A nickname
  // names one item, or two at most, so anything more widely shared is left out here.
  const uses = new Map<string, number>();
  for (const aliases of Object.values(abbreviations)) {
    for (const alias of aliases) uses.set(alias, (uses.get(alias) ?? 0) + 1);
  }
  for (const [type, all] of Object.entries(abbreviations)) {
    const aliases = all.filter((alias) => (uses.get(alias) ?? 0) <= 2);
    const item = getAllGameItems().find((i) => i.type === type);
    if (item && aliases.length > 0)
      entries.push({
        name: aliases.join(', '),
        text: item.name,
        href: itemPath(type),
        image: itemImageUrl(type),
        group: 'Item nicknames',
      });
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  return entries;
}
