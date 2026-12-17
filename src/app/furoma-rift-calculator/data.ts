import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';
import { poolSetupLoot } from '@/lib/setup-loot';
import type { ItemDropper, SetupLoot } from '@/types';

import {
  ENERCHI_CHARM,
  FRAGMENT,
  LOOT_ITEMS,
  SUPER_ENERCHI_CHARM,
  type LootItem,
  type PagodaLoot,
  type TrainingGroundsEnerchi,
} from './calc';

export const LOCATION = 'rift_furoma';

export const TOAST_SHEET = 'https://docs.google.com/spreadsheets/d/1FN-fIGz2uBnAUQTe-Ejcd04I_4WmXc3cyRhDObSigII/edit';
export const ULVER_SHEET = 'https://docs.google.com/spreadsheets/d/1WJ1gvQM9AQnefBlPgXM8L_U3Ehq_nu136vvtm556_os/edit';
export const PAGODA = 'Pagoda';
export const TRAINING_GROUNDS = 'Training Grounds';

/**
 * The slice of the catch rate data the planner needs: the Furoma Rift's populations and their mice, the Rift
 * weapons (Pagoda and Training Grounds mice only take Rift power), and every base and charm for the pickers.
 */
export function furomaRiftData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, { location: LOCATION, weapons: (row) => row[2] === 'rift' });
}

/** What each Furoma Rift mouse drops a catch, from MHCT's item drop rates. */
export function pagodaLoot(dropsFor: (itemId: number) => ItemDropper[]): PagodaLoot {
  const loot: PagodaLoot = {};
  for (const item of LOOT_ITEMS) {
    for (const row of dropsFor(item.id)) {
      if (!row.locations.includes('Furoma Rift')) continue;
      const mouse = row.mouse_slug.replaceAll('-', '_');
      loot[mouse] ??= { perCatch: {}, fragmentChance: 0 };
      loot[mouse].perCatch[item.type as LootItem] = row.drops_per_catch;
      if (item.type === FRAGMENT) loot[mouse].fragmentChance = row.drop_likelihood / 100;
    }
  }
  return loot;
}

const ENERCHI = 'combat_energy_stat_item';

/**
 * Enerchi per catch in the Training Grounds with each cheese, from MHCT's loot with every charm but the Enerchi
 * Charms, whose Enerchi the calculator adds on its own (see enerchiBonus).
 */
export function trainingGroundsEnerchi(setups: readonly SetupLoot[]): TrainingGroundsEnerchi {
  const enerchi: TrainingGroundsEnerchi = {};
  const cheeses = new Set(setups.filter((setup) => setup.stage === TRAINING_GROUNDS).map((setup) => setup.cheese));
  for (const cheese of cheeses) {
    const pooled = poolSetupLoot(
      setups,
      (setup) => setup.stage === TRAINING_GROUNDS && setup.cheese === cheese,
      new Set([ENERCHI_CHARM, SUPER_ENERCHI_CHARM]),
    );
    const drops = pooled.loot[ENERCHI];
    if (drops) enerchi[cheese] = { perCatch: drops.per_catch, dropChance: drops.chance, catches: pooled.catches };
  }
  return enerchi;
}
