import 'server-only';

import {
  getAllGameItems,
  getAllMice,
  getCatchRateData,
  getConvertiblesContaining,
  getGameItemBySlug,
  getItemDrops,
  getLocationLoot,
  getMouseDrops,
  itemSlug,
} from './game-data';
import { isEventLocation, isOpenNow } from './event-locations';
import { getItemSources, partText, shopLink } from './item-sources';
import type { DropAt, FarmDrop, FarmingData, FarmingItem, OtherSources } from './item-farming-plan';
import type { GameItem, LocationLootRow } from '@/types';

/** Work something out the first time it's asked for, then reuse it. */
function lazy<T>(load: () => T): () => T {
  let value: { current: T } | null = null;
  return () => (value ??= { current: load() }).current;
}

/** The estimator's location IDs by the names the drop records use. */
const locationIds = lazy(() => new Map(getCatchRateData().locations.map((place) => [place.name, place.id])));

/** "location|mouse" for every mouse that has attraction data somewhere at a location. */
const attracted = lazy(() => {
  const raw = getCatchRateData();
  const keys = new Set<string>();
  for (const [location, , , , , , ...pairs] of raw.populations) {
    for (let i = 0; i < pairs.length; i += 2) keys.add(raw.locations[location].id + '|' + raw.mice[pairs[i]][0]);
  }
  return keys;
});

/**
 * Mouse pages keep each mouse's 50 likeliest drops, and item pages each item's 50 likeliest droppers. Together they
 * find mice that one list cut off.
 */
const droppersFromMice = lazy(() => {
  const byItem = new Map<number, { mouse: string; name: string; row: ReturnType<typeof getMouseDrops>[number] }[]>();
  for (const mouse of getAllMice()) {
    for (const row of getMouseDrops(mouse.id)) {
      const rows = byItem.get(row.id) ?? [];
      rows.push({ mouse: mouse.type, name: mouse.name, row });
      byItem.set(row.id, rows);
    }
  }
  return byItem;
});

/** A location's own drop rate for the mouse that's likeliest to drop the item there, by "item|location|mouse". */
const locationRates = lazy(() => {
  const rates = new Map<string, LocationLootRow>();
  for (const [name, id] of locationIds()) {
    for (const row of getLocationLoot(name)) {
      rates.set(row.id + '|' + id + '|' + row.mouse_slug.replaceAll('-', '_'), row);
    }
  }
  return rates;
});

const round = (value: number) => Math.round(value * 10000) / 10000;

function dropAt(
  location: string,
  rate: { drop_likelihood?: number; rate?: number; drops_per_catch: number; catches: number },
  pooled: boolean,
): DropAt {
  const chance = (rate.drop_likelihood ?? rate.rate ?? 0) / 100;
  return {
    location,
    chance: round(chance),
    quantity: chance > 0 ? round(rate.drops_per_catch / chance) : 0,
    catches: rate.catches,
    pooled,
  };
}

/**
 * The mice that drop an item, at each location where the estimator has attraction data for them. A rate covers all of
 * a mouse's locations, except where the location's loot table has that mouse's own rate there.
 */
export function farmDrops(itemId: number): FarmDrop[] {
  const rows = new Map<
    string,
    { name: string; locations: string[]; drop_likelihood: number; drops_per_catch: number; catches: number }
  >();
  for (const row of getItemDrops(itemId))
    rows.set(row.mouse_slug.replaceAll('-', '_'), { ...row, name: row.mouse_name });
  for (const { mouse, name, row } of droppersFromMice().get(itemId) ?? []) {
    if (!rows.has(mouse)) rows.set(mouse, { ...row, name });
  }
  const ids = locationIds();
  const keys = attracted();
  const own = locationRates();
  const drops: FarmDrop[] = [];
  for (const [mouse, row] of rows) {
    if (!row.catches || !row.drops_per_catch) continue;
    const at: DropAt[] = [];
    for (const name of row.locations) {
      const location = ids.get(name);
      if (!location || !keys.has(location + '|' + mouse)) continue;
      const local = own.get(itemId + '|' + location + '|' + mouse);
      at.push(local ? dropAt(location, local, false) : dropAt(location, row, row.locations.length > 1));
    }
    if (at.length) drops.push({ mouse, name: row.name, at });
  }
  return drops;
}

function farmingItem(item: GameItem): FarmingItem {
  return { id: item.id, type: item.type, name: item.name, slug: itemSlug(item.type) };
}

/** Items that some mouse drops somewhere the estimator has attraction data, by name. */
export const farmableItems = lazy(() =>
  getAllGameItems()
    .filter((item) => farmDrops(item.id).length > 0)
    .map(farmingItem)
    .sort((a, b) => a.name.localeCompare(b.name)),
);

function shopName(name: string) {
  if (isEventLocation(name)) return { name, note: isOpenNow(name) ? 'event, open now' : 'event only' };
  return { name, href: shopLink(name) };
}

/** The ways to get an item besides hunting, as the item page lists them. */
export function otherSources(item: GameItem): OtherSources {
  const sources = getItemSources(item.type);
  // Shops selling at the same price and terms read as one row.
  const groups = new Map<string, typeof sources.shops>();
  for (const row of sources.shops) {
    const key = JSON.stringify([row.gold_cost, row.item_costs, row.requirements]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const shops = [...groups.values()]
    .sort((a, b) => b.length - a.length || a[0].gold_cost - b[0].gold_cost)
    .map((rows) => ({
      shops: rows.map((row) => shopName(row.shop)).sort((a, b) => a.name.localeCompare(b.name)),
      price: rows[0].price,
      ...(rows[0].requirements.length && { requires: partText(rows[0].requirements) }),
    }));
  return {
    shops,
    recipes: sources.recipes.map((recipe) => ({
      name: recipe.name,
      type: recipe.type,
      ingredients: partText(recipe.ingredients),
    })),
    potions: sources.madeWithPotion.map((row) => ({
      title: row.title?.name ?? row.title_required,
      text:
        partText([row.potion, row.input]) +
        (row.gold_cost > 0 ? ' + ' + partText([{ type: 'gold', name: 'Gold', quantity: row.gold_cost }]) : '') +
        ' → ' +
        partText([row.output]),
    })),
    smashedFrom: sources.smashedFrom.map((part) => ({
      name: part.name,
      slug: itemSlug(part.type),
      quantity: part.quantity,
    })),
    convertibles: getConvertiblesContaining(item.id).map(({ name, slug }) => ({ name, ...(slug && { slug }) })),
    storePacks: sources.store.length,
    tradable: Boolean(item.is_tradable),
  };
}

/** Everything the planner needs for an item, by its page slug. */
export function farmingData(slug: string): FarmingData | undefined {
  const item = getGameItemBySlug(slug);
  if (!item) return;
  const drops = farmDrops(item.id);
  const closed = new Set<string>();
  for (const [name, id] of locationIds()) if (!isOpenNow(name)) closed.add(id);
  return {
    item: farmingItem(item),
    drops,
    closed: [...closed].filter((id) => drops.some((drop) => drop.at.some((at) => at.location === id))),
    others: otherSources(item),
  };
}
