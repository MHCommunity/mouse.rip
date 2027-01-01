import 'server-only';

import type { GameItem } from '@/types';
import items from '@/data/generated/game-items-search.json';
import potions from '@/data/generated/potions.json';
import recipes from '@/data/generated/recipes.json';
import shops from '@/data/generated/shops.json';
import titles from '@/data/generated/titles.json';
import {
  cheapestCosts,
  bestRoutes,
  costTree,
  costTotals,
  routeLabel,
  buildEconomyData,
  type EconomyData,
} from '@/lib/economy-cheese-cost';
import { formatNumber } from '@/utils';
import { isOpenNow } from '@/lib/event-locations';

/** Ronza comes and goes, and event shops close with their event: neither should set a price. */
const openShop = (name: string) => !name.startsWith('Ronza') && isOpenNow(name);

function build(roots?: string[]): EconomyData {
  return buildEconomyData({ shops, recipes, potions, items, titles, open: openShop, roots });
}

let baits: EconomyData | undefined;

/** Every bait and what it's made from, priced from shops until the browser has Markethunt's prices. */
export function getBaitEconomy(): EconomyData {
  return (baits ??= build());
}

/** The baits and every crafting ingredient, for the crafting planner's costs as well as the cheese tools. */
export function getFullEconomy(): EconomyData {
  const roots = [
    ...items.filter((item) => item.classification === 'bait').map((item) => item.type),
    ...recipes.flatMap((recipe) => recipe.ingredients.map((part) => part.type)),
  ];
  return build(roots);
}

let baitCosts: ReturnType<typeof cheapestCosts> | undefined;
/** One example per method, with unpriced inputs beside the total. */
export function baitBatches(type: string) {
  const data = getBaitEconomy();
  if (!data.routes[type]?.length) return [];
  const costs = (baitCosts ??= cheapestCosts(data, { goldShopsOnly: true }));
  const options = bestRoutes(data, type).flatMap((route) => {
    if (route.parts.some((part) => part.type === type)) return [];
    const tree = costTree(type, 1, costs, new Set(), route);
    if (!tree.gold || !Number.isFinite(tree.gold)) return [];
    // The brew already names its potion. Keep it in the comparison, but list it just once.
    const { farmed } = costTotals(tree);
    const missing = farmed
      .filter((part) => !(route.kind === 'potion' && part.type === route.potion && part.quantity === 1))
      .map((part) => formatNumber(part.quantity) + ' × ' + (data.items[part.type]?.name ?? part.type));
    const unit = tree.gold / tree.quantity;
    const price =
      formatNumber(tree.gold) +
      ' gold' +
      (tree.quantity > 1
        ? ' for ' + formatNumber(tree.quantity) + ' (' + formatNumber(Math.round(unit)) + ' gold per piece)'
        : '');
    const method = route.kind === 'recipe' ? 'Craft' : routeLabel(route, data);
    const label = route.kind === 'shop' && tree.gold > route.gold ? method + ' (including ingredients)' : method;
    return [
      {
        kind: route.kind,
        unit,
        missing: farmed.length,
        method: label,
        direct: route.kind === 'shop' && !route.pack && tree.gold === route.gold,
        price,
        extra: missing.length ? ', plus ' + missing.join(', ') : '',
        recipe: route.kind === 'recipe' ? route.recipe : undefined,
      },
    ];
  });
  options.sort((a, b) => a.missing - b.missing || a.unit - b.unit);
  return options.filter((option, i) => options.findIndex((other) => other.kind === option.kind) === i);
}

/** A potion's ingredient cost only helps hunters who have the potion. */
export function baitSources(item: Pick<GameItem, 'classification' | 'type' | 'is_tradable'>) {
  const batches = item.classification === 'bait' ? baitBatches(item.type) : [];
  // Direct purchases already have an exact shop row. Keep packs and totals that include ingredients.
  return {
    batches: batches.filter((batch) => !batch.direct),
    checkMarket: item.is_tradable && batches[0]?.kind === 'potion',
  };
}
