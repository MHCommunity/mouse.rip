import 'server-only';

import items from '@/data/generated/game-items-search.json';
import potions from '@/data/generated/potions.json';
import recipes from '@/data/generated/recipes.json';
import shops from '@/data/generated/shops.json';
import titles from '@/data/generated/titles.json';
import { buildEconomyData, type EconomyData } from '@/lib/economy-cheese-cost';
import type { ProfitLoot, ProfitLootFile } from '@/lib/economy-profit';
import { LOCATION_ALIASES, isOpenNow } from '@/lib/event-locations';
import { getAllMice, getCatchRateData, getLocationLoot, getMouseDrops } from '@/lib/game-data';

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

/**
 * What each location's mice drop there, for the profit ranking: each mouse's MHCT drops (pooled over its locations)
 * that are in the location's own loot table. That table already leaves out event and site-wide drops.
 */
export function getProfitLoot(): ProfitLootFile {
  const raw = getCatchRateData();
  const idByType = new Map(getAllMice().map((mouse) => [mouse.type, mouse.id]));
  const loot: ProfitLoot = {};
  for (const row of raw.populations) {
    const location = raw.locations[row[0]];
    const table = new Set(getLocationLoot(LOCATION_ALIASES[location.name] ?? location.name).map((entry) => entry.id));
    const drops = (loot[location.id] ??= {});
    for (let i = 6; i < row.length; i += 2) {
      const mouse = String(raw.mice[row[i]][0]);
      if (mouse in drops) continue;
      const id = idByType.get(mouse);
      drops[mouse] =
        id === undefined
          ? []
          : getMouseDrops(id)
              .filter((drop) => table.has(drop.id) && drop.drops_per_catch > 0)
              .map((drop) => [drop.id, drop.drops_per_catch]);
    }
  }
  const names = new Map(items.map((item) => [item.id, item]));
  const used: ProfitLootFile['items'] = {};
  for (const drops of Object.values(loot)) {
    for (const rows of Object.values(drops)) {
      for (const [id] of rows) {
        const item = names.get(id);
        if (item) used[id] = { name: item.name, type: item.type };
      }
    }
  }
  return { loot, items: used };
}
