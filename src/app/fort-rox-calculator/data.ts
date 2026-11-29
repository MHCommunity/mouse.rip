import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';
import type { ItemDropper } from '@/types';

import type { LootPerMouse } from './calc';

export const LOCATION = 'fort_rox';

/** The trap types the planner asks for: Shadow for the weremice, Arcane for the cosmic critters. */
const POWER_TYPES = new Set(['arcane', 'shadow']);

/**
 * The slice of the catch rate data the planner needs: Fort Rox's populations and their mice, the Arcane and Shadow
 * weapons, and every base and charm for the pickers.
 */
export function fortRoxData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, { location: LOCATION, weapons: (row) => POWER_TYPES.has(row[2]) });
}

export const HOWLITE = 2221;
export const BLOODSTONE = 2217;

/** Howlite and Bloodstone per catch for each Fort Rox mouse that drops them, from MHCT's item drop rates. */
export function fortRoxLoot(dropsFor: (itemId: number) => ItemDropper[]): LootPerMouse {
  const loot: LootPerMouse = {};
  for (const [itemId, key] of [
    [HOWLITE, 'howlite'],
    [BLOODSTONE, 'bloodstone'],
  ] as const) {
    for (const row of dropsFor(itemId)) {
      if (!row.locations.includes('Fort Rox')) continue;
      const mouse = row.mouse_slug.replaceAll('-', '_');
      loot[mouse] ??= { howlite: 0, bloodstone: 0 };
      loot[mouse][key] = row.drops_per_catch;
    }
  }
  return loot;
}
