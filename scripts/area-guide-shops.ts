// Prints a location's shop as the area guides quote it: every item with its gold cost, item costs, and
// requirements, from shops.json. Weapons and bases also get their power, power bonus, and luck from the game items.
//
//   bun scripts/area-guide-shops.ts queso_geyser rift_furoma

import shops from '@/data/generated/shops.json';
import items from '@/data/generated/game-items.json';

interface ShopItem {
  type: string;
  name: string;
  category: string;
  gold_cost: number;
  item_costs: { type: string; name: string; quantity: number }[];
  requirements: unknown[];
}

interface Stats {
  power_type: string;
  power_formatted: string;
  power_bonus_formatted: string;
  luck_formatted: string;
}

const stats = new Map(
  (items as unknown as { type: string; has_stats?: Stats }[]).map((item) => [item.type, item.has_stats]),
);

const number = new Intl.NumberFormat('en-US');

for (const id of process.argv.slice(2)) {
  const shop = (shops as { id: string; name: string; items: ShopItem[] }[]).find((entry) => entry.id === id);
  if (!shop) {
    console.log(`No shop ${id}`);
    continue;
  }
  console.log(`\n# ${shop.name} (${id})\n`);
  for (const item of shop.items) {
    const stat = stats.get(item.type);
    const gear =
      item.category === 'weapon' || item.category === 'base'
        ? ` [${stat?.power_type ?? ''} ${stat?.power_formatted ?? '?'} power, ${stat?.power_bonus_formatted ?? '?'} bonus, ${stat?.luck_formatted ?? '?'} luck]`
        : '';
    const costs = [
      item.gold_cost ? `${number.format(item.gold_cost)} gold` : null,
      ...item.item_costs.map((cost) => `${number.format(cost.quantity)} ${cost.name}`),
    ]
      .filter(Boolean)
      .join(', ');
    const requirements = item.requirements.length ? ` REQUIRES ${JSON.stringify(item.requirements)}` : '';
    console.log(
      `- ${item.name} (${item.category}, /items/${item.type.replaceAll('_', '-')})${gear}: ${costs}${requirements}`,
    );
  }
}
