import 'server-only';
import { getAllGameItems } from './game-data';
import store from '@/data/generated/store.json';
import potions from '@/data/generated/potions.json';
import { recipeNotes } from './item-records';
import shops from '@/data/generated/shops.json';
import { compareCheeseOrder } from '@/lib/cheese-order';
import { eventAreaPath, preferOpen } from '@/lib/event-locations';
import rawRecipes from '@/data/generated/recipes.json';
import type { Recipe, Part } from '@/lib/crafting';
import { formatNumber } from '@/utils';
import { getLocations, getTitles } from '@/lib/site-data';

export const locations = new Map(
  getLocations()
    .flatMap((r) => r.locations)
    .map((l) => [l.name, l.id]),
);
export const recipes: Recipe[] = rawRecipes.flatMap(
  ({ name, type, result, quantity, ingredients, ingredient_source }) => {
    const record = ingredients?.length && ingredient_source ? { ingredients, ingredient_source } : recipeNotes[type];
    return record ? [{ name, type, result, quantity, ...record }] : [];
  },
);
const titles = new Map(getTitles().map((t) => [t.id, t]));
const conversions = potions
  .flatMap(({ type, name, recipes }) =>
    recipes.map((r) => ({ ...r, potion: { type, name, quantity: 1 }, title: titles.get(r.title_required) })),
  )
  .sort((a, b) => (a.title?.order ?? 0) - (b.title?.order ?? 0) || compareCheeseOrder(a.input.name, b.input.name));
type Conversion = (typeof conversions)[number];
/** "3 × Rift Circuitry, 158,175 gold": gold is an amount, not a count of things. */
export const partText = (parts: Part[]) =>
  parts
    .map((p) => (p.name === 'Gold' ? formatNumber(p.quantity) + ' gold' : formatNumber(p.quantity) + ' × ' + p.name))
    .join(', ');
export const listings = shops.flatMap((shop) =>
  shop.items.map((item) => ({
    ...item,
    shop: shop.name,
    location: shop.id,
    price:
      [item.gold_cost ? formatNumber(item.gold_cost) + ' gold' : '', partText(item.item_costs)]
        .filter(Boolean)
        .join(' + ') || 'No listed cost',
    requirement: item.requirements.length ? ' (requires ' + partText(item.requirements) + ')' : '',
  })),
);
export function shopLink(name: string) {
  const id = locations.get(name);
  return id ? '/locations/' + id : eventAreaPath(name);
}

type Listing = (typeof listings)[number];
type ItemSources = {
  discards: boolean;
  parts: Part[];
  smashedFrom: Part[];
  store: { name: string; quantity: number }[];
  madeWithPotion: Conversion[];
  potionUses: Conversion[];
  shops: Listing[];
  recipes: Recipe[];
  ingredientFor: Recipe[];
  trades: Listing[];
};
const emptySources = (): ItemSources => ({
  discards: false,
  parts: [],
  smashedFrom: [],
  store: [],
  madeWithPotion: [],
  potionUses: [],
  shops: [],
  recipes: [],
  ingredientFor: [],
  trades: [],
});
const index = new Map<string, ItemSources>();
function entry(type: string): ItemSources {
  let value = index.get(type);
  if (!value) {
    value = emptySources();
    index.set(type, value);
  }
  return value;
}

// A prerequisite isn't part of a shop's price. Only count items spent in a trade.
for (const row of listings) {
  entry(row.type).shops.push(row);
  for (const cost of row.item_costs) entry(cost.type).trades.push(row);
}
// Ronza's Traveling Shoppe and the event areas sell a lot for a few weeks a year. While closed, list them only for
// items no open shop sells.
for (const value of index.values()) value.shops = preferOpen(value.shops, (row) => row.shop);
for (const recipe of recipes) {
  entry(recipe.result.type).recipes.push(recipe);
  for (const part of recipe.ingredients) entry(part.type).ingredientFor.push(recipe);
}

for (const pack of store) {
  // The game breaks some pack names over two lines.
  const name = pack.name.replace(/\s*<br\s*\/?>\s*/gi, ' ');
  for (const reward of pack.items) {
    const rows = entry(reward.type).store;
    if (!rows.some((row) => row.name === name && row.quantity === reward.quantity))
      rows.push({ name, quantity: reward.quantity });
  }
}
for (const row of conversions) {
  entry(row.output.type).madeWithPotion.push(row);
  entry(row.input.type).potionUses.push(row);
  if (row.input.type !== row.potion.type) entry(row.potion.type).potionUses.push(row);
}

// Wait until prepareGameData has loaded game-items.json on the Worker.
// The item record lists the exact yields, including upgrades that return several parts.
let partsReady = false;
function indexParts() {
  const items = new Map(getAllGameItems().map((item) => [item.type, item]));
  for (const item of items.values()) {
    if (!item.is_smashable || !item.parts) continue;
    // Abandoning an assignment has a sentinel output, never a collectible reward.
    if (item.parts.nothing_stat_item) {
      entry(item.type).discards = true;
      continue;
    }
    for (const [type, quantity] of Object.entries(item.parts)) {
      const part = items.get(type);
      if (!part || !Number.isSafeInteger(quantity) || quantity <= 0) continue;
      entry(item.type).parts.push({ type, name: part.name, quantity });
      entry(type).smashedFrom.push({ type: item.type, name: item.name, quantity });
    }
  }
  partsReady = true;
}

export function getItemSources(type: string): ItemSources {
  if (!partsReady) indexParts();
  return index.get(type) ?? emptySources();
}
