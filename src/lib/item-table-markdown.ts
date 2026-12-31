import 'server-only';

import { link, table } from './agents/markdown';
import { CLASSIFICATION_DESCRIPTIONS } from './item-classifications';
import { CHEESE_EFFECTS, defaultGearSort, isGearKind, sortGear, type GearRow, type ShopCell } from './item-table';
import { baitRows, gearRows, rankTitles } from './item-table-rows';
import { powerTypeLabel } from './power-types';
import { formatNumber } from '@/utils';

const SOURCE_NAMES: Record<GearRow['sources'][number], string> = {
  shop: 'Shop',
  recipe: 'Recipe',
  potion: 'Potion',
  store: 'MouseHunt Store',
  other: 'Other sources',
};

const dash = '–';
const stat = (value: number, suffix = '') => (value ? formatNumber(value) + suffix : dash);

function price(text: string, shop: ShopCell | null) {
  if (!shop) return dash;
  return (
    text + ' (' + link(shop.name, shop.href) + (shop.others ? ' and ' + formatNumber(shop.others) + ' more' : '') + ')'
  );
}

function sources(row: GearRow) {
  const names = row.sources.map((source) =>
    source === 'recipe' && row.recipe ? link('Recipe', '/reference/crafting?item=' + row.recipe) : SOURCE_NAMES[source],
  );
  return names.join(', ') + (row.limited ? ' (limited edition)' : '');
}

/**
 * The stat table on the weapon, base, and charm pages, or the bait table, as Markdown, in the page's default order.
 * Undefined for the other item types, which keep their plain list.
 */
export function itemTypeTableMarkdown(type: string): string | undefined {
  if (type === 'bait') {
    const rows = baitRows();
    return [
      CLASSIFICATION_DESCRIPTIONS.bait,
      table(
        ['Bait', 'Shop price', 'Recipe', 'Tradable', 'Used in'],
        rows.map((row) => [
          link(row.name, '/items/' + row.slug),
          price(row.priceText, row.shop),
          row.recipes.length
            ? row.recipes.map((recipe) => link(recipe.name, '/reference/crafting?item=' + recipe.type)).join(', ')
            : row.potion
              ? 'Potion'
              : dash,
          row.tradable ? 'Yes' : 'No',
          row.locations.map((location) => link(location.name, location.href)).join(', ') || dash,
        ]),
      ),
    ].join('\n\n');
  }
  if (!isGearKind(type)) return undefined;
  const ranks = new Map(rankTitles().map((title) => [title.order, title.name]));
  const rows = sortGear(gearRows(type), defaultGearSort(type));
  const weapons = type === 'weapon';
  const ranked = type !== 'trinket';
  const headers = [
    'Name',
    weapons && 'Power type',
    'Power',
    'Power bonus',
    'Luck',
    'Attraction bonus',
    'Cheese effect',
    ranked && 'Rank',
    'Where to get it',
    'Shop price',
  ].filter((header): header is string => Boolean(header));
  return [
    CLASSIFICATION_DESCRIPTIONS[type],
    table(
      headers,
      rows.map((row) =>
        [
          link(row.name, '/items/' + row.slug),
          weapons ? (row.powerType ? powerTypeLabel(row.powerType) : dash) : null,
          stat(row.power),
          stat(row.bonus, '%'),
          stat(row.luck),
          stat(row.attraction, '%'),
          row.freshness ? CHEESE_EFFECTS[row.freshness] : dash,
          ranked ? (ranks.get(row.rank) ?? dash) : null,
          sources(row),
          price(row.priceText, row.shop),
        ].filter((cell): cell is string => cell !== null),
      ),
    ),
  ].join('\n\n');
}
