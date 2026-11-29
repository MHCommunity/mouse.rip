import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';
import { poolSetupLoot } from '@/lib/setup-loot';
import type { SetupLoot } from '@/types';

import type { ChargingLoot } from './calc';

export const LOCATION = 'rift_bristle_woods';
export const CHEESE = 'runic_string_cheese';

/** The Acolyte Chamber's populations, by what's been cleared on the way. */
export const CHAMBERS = [
  { stage: 'Acolyte', label: 'Guard Barracks not cleared' },
  { stage: "Acolyte (Paladin's Bane)", label: 'Guard Barracks cleared' },
  { stage: "Acolyte (Paladin's Bane) (Pursued)", label: 'Guard Barracks cleared, Portal Pursuer following' },
] as const;

export type Chamber = (typeof CHAMBERS)[number]['stage'];

const STAGES = new Set<string>(CHAMBERS.map((chamber) => chamber.stage));

/**
 * The slice of the catch rate data the planner needs: the Acolyte Chamber's Runic String Cheese populations and
 * their mice, the Rift weapons, and every base and charm for the pickers.
 */
export function sandCalculatorData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, {
    location: LOCATION,
    populations: (row, full) => STAGES.has(full.stages[row[1]]) && full.cheeses[row[2]]?.type === CHEESE,
    // The chamber's mice can only be caught with Rift power.
    weapons: (row) => row[2] === 'rift',
  });
}

/** The Rift loot that charges the Obelisk. */
export const LOOT_ITEMS = [
  { type: 'rift_clockwork_cog_stat_item', name: 'Clockwork Cog' },
  { type: 'rift_quantum_quartz_stat_item', name: 'Quantum Quartz' },
  { type: 'rift_sprocket_stat_item', name: 'Tiny Sprocket' },
  { type: 'rift_hourglass_sand_stat_item', name: 'Time Sand' },
  { type: 'runic_string_cheese_potion', name: 'Runic String Cheese Potion' },
] as const;

/**
 * Rift loot per catch while charging, from MHCT's catches with Runic String Cheese in the Acolyte Chamber (MHCT has one
 * stage for it, whatever's been cleared). An item MHCT hasn't seen drop there counts as none.
 */
export function chargingLoot(setups: readonly SetupLoot[]): ChargingLoot {
  const { loot } = poolSetupLoot(setups, (setup) => setup.mhct_stage === 'Acolyte' && setup.cheese === CHEESE);
  return LOOT_ITEMS.map(({ type }) => ({
    type,
    perCatch: loot[type]?.per_catch ?? 0,
    dropChance: loot[type]?.chance ?? 0,
  }));
}
