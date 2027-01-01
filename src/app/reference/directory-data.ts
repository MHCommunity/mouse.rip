import 'server-only';
import abbreviations from '@/data/generated/item-abbreviations.json';
import locationAbbreviations from '@/data/location-abbreviations.json';
import { getLocations } from '@/lib/site-data';
import { shopLink, getItemSources, partText, listings } from '@/lib/item-sources';
import { getAllGameItems, getItemDrops, getConvertiblesContaining, itemSlugForId } from '@/lib/game-data';
import { type Part, itemPath } from '@/lib/crafting';
import { itemImageUrl, locationImageUrl } from '@/lib/image-urls';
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
          trades.length === 1
            ? undefined
            : 'Spend in ' +
              shops.slice(0, 2).join(' or ') +
              (shops.length > 2 ? ' and ' + formatCount(shops.length - 2, 'more location') : ''),
        more: trades.length > 1 ? 'What it buys (' + trades.length + ')' : undefined,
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

/** What the glossary adds to a location's shorthand: a line about the place, and nicknames search doesn't use. */
const LOCATION_NOTES: Record<string, { detail: string; aliases?: string[] }> = {
  'Bristle Woods Rift': { detail: 'The rift with the Acolyte Chamber.' },
  'Floating Islands': { detail: 'The region with island tiles, wardens, and paragons.' },
  'Furoma Rift': { detail: 'Batteries power your trap here.' },
  'Moussu Picchu': { detail: 'Build up wind and rain here.' },
  'Valour Rift': { detail: 'The rift with the Tower of Valour.', aliases: ['VRift'] },
};

export function glossaryEntries() {
  const terms = [
    [
      'AR',
      'Attraction rate',
      'Chance of attracting a mouse per hunt. For a specific mouse, multiply the bait’s attraction rate by that mouse’s share of visits.',
    ],
    ['CR', 'Catch rate', 'The share of encounters that end in a catch.'],
    ['CRE', 'Catch rate estimator', 'Uses your location, cheese, and gear.'],
    ['FTA', 'Failure to attract', 'A hunt where no mouse visits your trap.'],
    ['FTC', 'Failure to catch', 'A mouse visits your trap and escapes.'],
    ['Minluck', 'Minimum luck', 'The least luck that guarantees a catch when a mouse visits under standard rules.'],
    ['LGS', 'Lucky Golden Shield', 'Adds 7 luck to your setup.'],
    ['MHCT', 'MouseHunt Community Tools', 'Hunt records contributed by players.'],
    ['MHI', 'MouseHunt Improved', 'A browser extension for MouseHunt.'],
    ['LE', 'Limited edition', 'Items available for a limited time.'],
    ['SB+', 'SUPER|brie+', 'A cheese hunters also use in trades.'],
    ['GWH', 'Great Winter Hunt', 'Send Snow Golems to collect loot.'],
  ];
  const entries: (Entry & { text: string })[] = terms.map(([name, text, detail]) => ({
    name,
    text,
    detail,
    group: 'Hunting terms',
  }));
  // Location shorthand, from the same list search uses. A location's entry links to its page, or its region's.
  const regions = getLocations();
  for (const [name, aliases] of Object.entries(locationAbbreviations)) {
    const location = regions.flatMap((region) => region.locations).find((entry) => entry.name === name);
    const region = location ? undefined : regions.find((entry) => entry.name === name);
    const extra = LOCATION_NOTES[name];
    entries.push({
      name: [...aliases, ...(extra?.aliases ?? [])].join(', '),
      text: name,
      detail: extra?.detail,
      href: location ? '/locations/' + location.id : region && '/regions/' + region.id,
      image: location ? locationImageUrl(location.id) : undefined,
      group: 'Location abbreviations',
    });
  }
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
