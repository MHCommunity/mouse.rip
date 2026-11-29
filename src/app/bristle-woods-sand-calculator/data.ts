import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';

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
