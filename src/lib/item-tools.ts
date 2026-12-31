import 'server-only';

import {
  BEANSTER,
  BEANSTALK_LOOT_ITEMS,
  LAVISH_BEANSTER,
  LEAPING_LAVISH_BEANSTER,
  ROYAL_BEANSTER,
} from './beanstalk-items';
import { getBaitEconomy } from './economy-data';
import { getCatchRateData, getItemDrops, itemSlug } from './game-data';
import { getUpgradeCatalog } from './upgrade-catalog-data';
import type { GameItem } from '@/types';

/** A calculator or planner that works with an item, as its item page links it. */
export interface ItemTool {
  name: string;
  href: string;
}

/** The items an area calculator counts or uses, by the calculator. */
const AREA_TOOLS: { name: string; href: string; items: (type: string) => boolean }[] = [
  {
    name: 'Fiery Warpath calculator',
    href: '/fiery-warpath-calculator',
    items: (type) =>
      /^(super_)?flame_march_[a-z]+_trinket$/.test(type) || ['gargantua_trinket', 'monger_trinket'].includes(type),
  },
  {
    name: 'Sunken City calculator',
    href: '/sunken-city-calculator',
    items: (type) =>
      [
        'water_jet_trinket',
        'smart_water_jet_trinket',
        'anchor_trinket',
        'golden_anchor_trinket',
        'spiked_anchor_trinket',
        'ultimate_anchoring_trinket',
        'oxygen_burst_trinket',
        'oxygen_stat_item',
        'depth_charge_base',
      ].includes(type),
  },
  {
    name: 'Bountiful Beanstalk calculator',
    href: '/bountiful-beanstalk-calculator',
    items: (type) =>
      (
        [...BEANSTALK_LOOT_ITEMS, BEANSTER, LAVISH_BEANSTER, LEAPING_LAVISH_BEANSTER, ROYAL_BEANSTER] as string[]
      ).includes(type) && type !== 'ancient_relic_collectible',
  },
  {
    name: 'Valour Rift simulator',
    href: '/valour-rift-simulator',
    items: (type) => ['rift_gauntlet_fuel_stat_item', 'ultimate_trinket', 'valour_rift_prestige_base'].includes(type),
  },
  {
    name: 'Golem planner',
    href: '/golem-planner',
    items: (type) =>
      [
        'golem_part_head_stat_item',
        'golem_part_torso_stat_item',
        'golem_part_limb_stat_item',
        'hailstone_stat_item',
        'golem_upgrade_stat_item',
        'golem_magical_hat_stat_item',
        'golden_scarf_stat_item',
        'jingle_bell_stat_item',
      ].includes(type),
  },
];

let upgradeTypes: Set<string> | undefined;
let attracted: { locations: Map<string, string>; mice: Set<string> } | undefined;

/**
 * Whether the item farming planner can rank places for an item: a mouse drops it somewhere the catch rate data has
 * attraction for that mouse. The planner counts these drop records and a few more; this reads only the data an item
 * page already has, as pages rendered on the Worker must.
 */
function farmable(item: GameItem) {
  if (!attracted) {
    const raw = getCatchRateData();
    const mice = new Set<string>();
    for (const [location, , , , , , ...pairs] of raw.populations)
      for (let i = 0; i < pairs.length; i += 2) mice.add(raw.locations[location].id + '|' + raw.mice[pairs[i]][0]);
    attracted = { locations: new Map(raw.locations.map((place) => [place.name, place.id])), mice };
  }
  const { locations, mice } = attracted;
  return getItemDrops(item.id).some(
    (row) =>
      row.catches > 0 &&
      row.drops_per_catch > 0 &&
      row.locations.some((name) => mice.has(locations.get(name) + '|' + row.mouse_slug.replaceAll('-', '_'))),
  );
}

/**
 * The site's calculators and planners for an item: what a cheese costs to make, where to farm an item that drops from
 * mice, the upgrade planner for a weapon or base in the trap progression guide, and the area calculator that counts it.
 */
export function itemTools(item: GameItem): ItemTool[] {
  const tools: ItemTool[] = [];
  const slug = itemSlug(item.type);
  for (const tool of AREA_TOOLS) if (tool.items(item.type)) tools.push({ name: tool.name, href: tool.href });
  if (item.classification === 'bait' && getBaitEconomy().routes[item.type]?.length)
    tools.push({ name: 'Cheese cost calculator', href: '/cheese-cost-calculator?cheese=' + item.type });
  if (farmable(item)) tools.push({ name: 'Item farming planner', href: '/item-farming-planner?item=' + slug });
  if (item.classification === 'weapon' || item.classification === 'base') {
    upgradeTypes ??= new Set(getUpgradeCatalog().options.map((option) => option.type));
    if (upgradeTypes.has(item.type)) tools.push({ name: 'Upgrade planner', href: '/upgrade-planner' });
  }
  return tools;
}
