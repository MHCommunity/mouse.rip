import 'server-only';

import type { GameItem } from '@/types';
import { formatCount } from '@/utils';
import { itemSlug } from './game-data';
import { itemDisplayName, itemSubgroup, subgroupLabel, subgroupsPresent } from './item-classifications';
import { itemDetails } from './item-details';
import { itemEnvironments, skinTarget } from './item-relations';
import { getItemSources } from './item-sources';

export function categoryDetail(item: GameItem): { hint?: string; outputs?: string[] } {
  switch (item.classification) {
    case 'convertible': {
      const { contents, packRewards } = itemDetails(item);
      const count = contents.length || packRewards.length;
      if (count) return { hint: formatCount(count, 'listed reward') };
      break;
    }
    case 'crafting_item': {
      const count = getItemSources(item.type).ingredientFor.length;
      if (count) return { hint: 'Used in ' + formatCount(count, 'recipe') };
      break;
    }
    case 'skin': {
      const trap = skinTarget(item);
      if (trap) return { hint: 'For ' + trap.name };
      break;
    }
    case 'map_piece': {
      const places = itemEnvironments(item);
      if (places.length) return { hint: places.map((p) => p.name).join(', ') };
      break;
    }
    case 'potion': {
      const uses = getItemSources(item.type).potionUses.filter((row) => row.potion.type === item.type);
      const outputs = [...new Set(uses.map((row) => row.output.name))];
      if (outputs.length === 1) return { hint: 'Makes ' + outputs[0] };
      if (outputs.length > 1)
        return { hint: 'Makes ' + outputs[0] + ' and ' + (outputs.length - 1) + ' more', outputs };
    }
  }
  return {};
}

export function categoryGroups(type: string, items: GameItem[]) {
  const grouped = Object.groupBy(items, (item) => itemSubgroup(item) ?? '');
  const ids = subgroupsPresent(type, Object.keys(grouped));
  return (ids.length > 1 ? ids : ['']).map((id) => ({
    id,
    label: id ? subgroupLabel(type, id) : '',
    rows: (id ? grouped[id]! : items).map((item) => ({
      slug: itemSlug(item.type),
      name: itemDisplayName(item),
      tradable: Boolean(item.is_tradable),
      ...categoryDetail(item),
    })),
  }));
}

export type CategoryGroup = ReturnType<typeof categoryGroups>[number];
