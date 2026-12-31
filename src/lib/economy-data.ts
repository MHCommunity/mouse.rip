import 'server-only';

import items from '@/data/generated/game-items-search.json';
import potions from '@/data/generated/potions.json';
import recipes from '@/data/generated/recipes.json';
import shops from '@/data/generated/shops.json';
import titles from '@/data/generated/titles.json';
import {
  cheapestCosts,
  costTree,
  costTotals,
  routeLabel,
  buildEconomyData,
  type EconomyData,
} from '@/lib/economy-cheese-cost';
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

/** Shop-price example only. Potions use the largest brew and name its title requirement. */
export function baitBatch(type: string) {
  const data = getBaitEconomy();
  if (!data.routes[type]?.length) return;
  const tree = costTree(type, 1, (baitCosts ??= cheapestCosts(data)));
  if (tree.source.kind !== 'route' || !tree.gold) return;
  const { route } = tree.source;
  const missing = costTotals(tree).farmed.map(
    (part) => part.quantity + ' ' + (data.items[part.type]?.name ?? part.type),
  );
  return {
    quantity: tree.quantity,
    gold: tree.gold,
    missing,
    method: routeLabel(route, data),
    recipe: route.kind === 'recipe' ? route.recipe : undefined,
  };
}
