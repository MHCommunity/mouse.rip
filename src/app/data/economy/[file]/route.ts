import { getAllGameItems, prepareGameData } from '@/lib/game-data';
import { getItemSources, partText } from '@/lib/item-sources';
import { isOpenNow } from '@/lib/event-locations';
import type { GearCosts } from '@/lib/economy-client';
import { getFullEconomy } from '@/lib/economy-data';

/**
 * The crafting costs' data, built from the shop, recipe, and potion files at build time and
 * fetched by the browser (see src/lib/economy-client.ts). Markethunt's prices are fetched separately, live.
 */
async function gearCosts() {
  await prepareGameData(['game-items.json']);
  const costs: GearCosts = {};
  const types = new Set(
    getAllGameItems()
      .filter((item) => item.classification === 'weapon' || item.classification === 'base')
      .map((item) => item.type),
  );
  for (const type of types) {
    const sources = getItemSources(type);
    // One recorded transaction, never a cheapest-price claim. A prerequisite isn't spent.
    const shop = sources.shops.find(
      (row) => row.price !== 'No listed cost' && !row.shop.startsWith('Ronza') && isOpenNow(row.shop),
    );
    const recipe = sources.recipes.find((row) => row.quantity === 1 && row.ingredients.length);
    const parts = shop?.item_costs ?? recipe?.ingredients;
    if (!parts) continue;
    const consumed = parts.filter((part) => types.has(part.type)).map((part) => part.type);
    const smash = parts.flatMap((part) =>
      getItemSources(part.type)
        .smashedFrom.filter((source) => types.has(source.type))
        .map((source) => ({ gear: source.type, part: part.name })),
    );
    costs[type] = {
      detail: shop ? shop.shop + ' — ' + shop.price + shop.requirement : 'Craft with ' + partText(parts),
      ...(smash.length && { smash }),
      ...(consumed.length && { consumed }),
    };
  }
  return costs;
}

const FILES: Record<string, () => unknown> = {
  'costs.json': getFullEconomy,
  'gear.json': gearCosts,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return Response.json(await FILES[file]());
}
