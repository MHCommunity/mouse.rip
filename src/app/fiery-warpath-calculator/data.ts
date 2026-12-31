import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';

export const LOCATION = 'desert_warpath';

/** The power types the planner asks for: Physical for most groups, Tactical, Hydro, and Arcane for the rest. */
export const POWER_TYPES = ['physical', 'tactical', 'hydro', 'arcane'] as const;
export type PowerTrap = (typeof POWER_TYPES)[number];

const KEPT = new Set<string>(POWER_TYPES);

/**
 * The slice of the catch rate data the planner needs: the Fiery Warpath's populations and their mice, the weapons of
 * the four power types its groups are weak to, and every base and charm for the pickers.
 */
export function fieryWarpathData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, { location: LOCATION, weapons: (row) => KEPT.has(row[2]) });
}
