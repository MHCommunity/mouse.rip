import 'server-only';

import { formatNumber } from '@/utils';
import { join, link, table } from './agents/markdown';
import { getUpgradeCatalog } from './upgrade-catalog-data';
import type { UpgradeCatalog, UpgradeOption, UpgradeSource } from './upgrade-catalog';

const andList = new Intl.ListFormat('en');
const orList = new Intl.ListFormat('en', { type: 'disjunction' });

/** "63,410 gold, 1 Master's Seal, and 1 Ambush Trap Blueprints", or "20 Radioactive Sludge". */
function price(source: UpgradeSource): string {
  return andList.format([
    ...(source.gold > 0 ? [formatNumber(source.gold) + ' gold'] : []),
    ...source.parts.map((part) => formatNumber(part.quantity) + ' ' + part.name),
  ]);
}

function where(source: UpgradeSource, names: Map<string, string>): string {
  const needs = source.needs.length
    ? 'needs ' +
      andList.format(source.needs.map((group) => orList.format(group.map((type) => names.get(type) ?? type))))
    : '';
  const place =
    source.kind === 'craft'
      ? 'crafted'
      : orList.format(source.places.slice(0, 3).map((place) => link(place.name, place.href))) +
        (source.places.length > 3 ? ` (and ${formatNumber(source.places.length - 3)} more)` : '');
  return [place, needs, source.closed ? 'event only' : ''].filter(Boolean).join('; ');
}

/** The way to buy an item that the lowest rank can use, open now if there is one. */
function firstSource(option: UpgradeOption): UpgradeSource | undefined {
  return option.sources.toSorted((a, b) => Number(a.closed) - Number(b.closed) || a.rank - b.rank)[0];
}

/**
 * The upgrade planner's Markdown: each step of the trap progression guide with the rank it needs, its price, and
 * where it's sold, from the same data the page compares.
 */
export function upgradePlannerMarkdown(catalog: UpgradeCatalog = getUpgradeCatalog()): string {
  const options = new Map(catalog.options.map((option) => [option.type, option]));
  const names = new Map(catalog.options.map((option) => [option.type, option.name]));
  const rankName = (order: number) => catalog.ranks.find((rank) => rank.order === order)?.name ?? '';
  const sections = catalog.paths
    .filter((path) => path.id !== 'skyport-chrome-bases')
    .map((path) => {
      const rows = path.rows.flatMap((row) =>
        row.types.map((type) => {
          const option = options.get(type);
          const source = option && firstSource(option);
          const name = link(option?.name ?? type.replaceAll('_', ' '), '/items/' + type.replaceAll('_', '-'));
          return [
            name + (row.optional ? ' (optional)' : ''),
            source ? rankName(source.rank) : '',
            source ? price(source) : 'Not sold in a shop',
            source ? where(source, names) : '',
          ];
        }),
      );
      return (
        '## ' +
        path.title +
        '\n\n' +
        table(['Item', 'Rank', 'Price', 'Where'], rows) +
        '\n\n' +
        link('Read this section of the trap progression guide', '/guides/trap-progression#' + path.id)
      );
    });
  return join(
    'Enter your rank, gold, and the weapons and bases you own on the page to see which upgrade raises your catch rate the most for the gold, at the location you hunt and the next one your rank opens. You can import your gear from a MouseHunt Improved Inventory export.',
    'The trap progression guide’s steps, with the lowest rank that can buy each one, its price, and where it’s sold:',
    ...sections,
    'Prices and shops come from the game data. A price in items, such as King’s Credit or Radioactive Sludge, has no gold value here.',
  );
}
