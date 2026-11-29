import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';

import { FRAGMENT, LOOT_ITEMS, type LootItem, type PagodaLoot } from './calc';

export const LOCATION = 'rift_furoma';

export const TOAST_SHEET = 'https://docs.google.com/spreadsheets/d/1FN-fIGz2uBnAUQTe-Ejcd04I_4WmXc3cyRhDObSigII/edit';
export const ULVER_SHEET = 'https://docs.google.com/spreadsheets/d/1WJ1gvQM9AQnefBlPgXM8L_U3Ehq_nu136vvtm556_os/edit';
export const PAGODA = 'Pagoda';
export const TRAINING_GROUNDS = 'Training Grounds';

/** A row of item-drops.json: one mouse that drops the item. */
export interface ItemDropper {
  mouse_slug: string;
  locations: string[];
  /** Percent of catches. */
  drop_likelihood: number;
  min: number;
  max: number;
}

/**
 * The slice of the catch rate data the planner needs: the Furoma Rift's populations and their mice, the Rift
 * weapons (Pagoda and Training Grounds mice only take Rift power), and every base and charm for the pickers.
 */
export function furomaRiftData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, { location: LOCATION, weapons: (row) => row[2] === 'rift' });
}

/** What each Furoma Rift mouse drops a catch, from MHCT's item drop rates. */
export function pagodaLoot(drops: Record<string, ItemDropper[]>): PagodaLoot {
  const loot: PagodaLoot = {};
  for (const item of LOOT_ITEMS) {
    for (const row of drops[String(item.id)] ?? []) {
      if (!row.locations.includes('Furoma Rift')) continue;
      const mouse = row.mouse_slug.replaceAll('-', '_');
      const chance = row.drop_likelihood / 100;
      loot[mouse] ??= { perCatch: {}, fragmentChance: 0 };
      loot[mouse].perCatch[item.type as LootItem] = chance * ((row.min + row.max) / 2);
      if (item.type === FRAGMENT) loot[mouse].fragmentChance = chance;
    }
  }
  return loot;
}
