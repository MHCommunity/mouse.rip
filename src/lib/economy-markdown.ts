import 'server-only';

import { join, link, table } from '@/lib/agents/markdown';
import { itemPath } from '@/lib/crafting';
import {
  cheapestCosts,
  costTotals,
  costTree,
  priceableBaits,
  routeLabel,
  type Cost,
  type EconomyData,
} from '@/lib/economy-cheese-cost';
import { getBaitEconomy } from '@/lib/economy-data';
import { formatGold } from '@/utils';

function how(cost: Cost, data: EconomyData): string {
  if (cost.source.kind === 'route') return routeLabel(cost.source.route, data);
  if (cost.source.kind === 'market') return 'Marketplace';
  return 'No gold price';
}

/**
 * The cheese cost calculator's Markdown: every bait's cheapest way at shop prices, which is what the page shows
 * before Markethunt's prices load. Marketplace prices change daily, so the document points to Markethunt for them.
 */
export function cheeseCostMarkdown(data: EconomyData = getBaitEconomy()): string {
  const costs = cheapestCosts(data);
  const rows = priceableBaits(data)
    .filter((item) => data.routes[item.type]?.length)
    .map((item) => {
      const cost = costs.get(item.type)!;
      const farmed = costTotals(costTree(item.type, 1, costs)).farmed.map(
        (entry) => data.items[entry.type]?.name ?? entry.type,
      );
      return [
        link(item.name, itemPath(item.type)),
        // Nothing to pay in gold, only items to farm: a 0 would read as free.
        cost.source.kind === 'farmed' || (cost.gold === 0 && farmed.length) ? '' : formatGold(cost.gold),
        how(cost, data),
        [...new Set(farmed)].join(', '),
      ];
    });
  return join(
    'What one piece of each MouseHunt cheese costs in gold through its whole crafting chain of shops, recipes, and potions, taking the cheapest way for each ingredient. Ingredients with no gold price (drops, chests, and event items) are listed and left out of the total. The calculator page adds Markethunt prices for tradable ingredients and shows the total in SUPER|brie+.',
    '[Open the calculator](/cheese-cost-calculator). Its address takes `cheese` (an item type such as `runic_cheese`), `quantity`, `title` (a title id such as `baron_baroness`, for potions that make more pieces at higher titles), and `free` (item types to count as free, separated by commas).',
    '## Cheapest way at shop prices\n\n' +
      table(['Cheese', 'Gold a piece', 'Cheapest way', 'Also needs (no gold price)'], rows),
    'Marketplace prices come from [Markethunt](https://markethunt.win).',
  );
}
function costsFor(params: URLSearchParams, data: EconomyData) {
  const type = params.get('cheese') ?? '';
  const item = data.items[type];
  const raw = params.get('quantity') ?? '1';
  const quantity = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!item || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1_000_000) return undefined;
  const title = params.get('title') ?? undefined;
  if (title !== undefined && !data.titles.some((entry) => entry.id === title)) return undefined;
  const free = new Set((params.get('free') ?? '').split(',').filter((entry) => data.items[entry]));
  const costs = cheapestCosts(data, { title, free });
  const tree = costTree(type, quantity, costs);
  return { type, item, quantity, costs, tree, totals: costTotals(tree) };
}

const amount = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });

/**
 * One cheese worked out from a calculator address, as the lines of a `.well-known/calculate` answer: the total, what
 * to buy, and the parts with no gold price. Undefined when the address names no cheese the data knows.
 */
export function cheeseCostLines(params: URLSearchParams, data: EconomyData = getBaitEconomy()): string[] | undefined {
  const found = costsFor(params, data);
  if (!found) return undefined;
  const { type, item, quantity, costs, tree, totals } = found;
  const name = (entry: string) => link(data.items[entry]?.name ?? entry, itemPath(entry));
  return [
    `${formatGold(tree.gold)} gold for ${amount(quantity)} ${item.name} at shop prices. Cheapest way: ${how(costs.get(type)!, data)}`,
    ...totals.bought.map(
      (entry) =>
        `Buy ${amount(entry.quantity)} ${name(entry.type)}: ${formatGold(entry.gold)} gold (${entry.source === 'market' ? 'Marketplace' : 'shop'})`,
    ),
    ...(totals.shopGold > 0
      ? [`${formatGold(totals.shopGold)} gold more for shop items that also take other items`]
      : []),
    ...(totals.potionGold > 0 ? [`${formatGold(totals.potionGold)} gold more to use potions`] : []),
    ...totals.farmed.map(
      (entry) => `${amount(entry.quantity)} ${name(entry.type)}: no gold price (from hunting, chests, or events)`,
    ),
  ];
}

/**
 * One cheese worked out from a calculator address (?cheese=runic_cheese&quantity=10&title=…&free=…), at shop prices,
 * for the calculator's Markdown answer. Undefined when the address names no cheese the data knows.
 */
export function cheeseCostCalculation(
  params: URLSearchParams,
  data: EconomyData = getBaitEconomy(),
): string | undefined {
  const found = costsFor(params, data);
  if (!found) return undefined;
  const { type, item, quantity, costs, tree, totals } = found;
  const name = (entry: string) => link(data.items[entry]?.name ?? entry, itemPath(entry));
  return join(
    `${formatGold(tree.gold)} gold for ${amount(quantity)} ${item.name} at shop prices. Cheapest way: ${how(costs.get(type)!, data)}.`,
    totals.bought.length > 0 &&
      '## What to buy\n\n' +
        table(
          ['Item', 'Quantity', 'Gold', 'From'],
          totals.bought.map((entry) => [
            name(entry.type),
            amount(entry.quantity),
            formatGold(entry.gold),
            entry.source === 'market' ? 'Marketplace' : 'Shop',
          ]),
        ),
    totals.shopGold > 0 && `Plus ${formatGold(totals.shopGold)} gold for shop items that also take other items.`,
    totals.potionGold > 0 && `Plus ${formatGold(totals.potionGold)} gold to use potions.`,
    totals.farmed.length > 0 &&
      '## No gold price\n\nThese come from hunting, chests, or events, so the total leaves them out.\n\n' +
        table(
          ['Item', 'Quantity'],
          totals.farmed.map((entry) => [name(entry.type), amount(entry.quantity)]),
        ),
    'Markethunt prices for tradable ingredients change daily: the calculator page adds them in the browser.',
  );
}
