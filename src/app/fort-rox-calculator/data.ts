import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';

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
