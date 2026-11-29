import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';

export const LOCATION = 'moussu_picchu';

/** The trap types the planner asks for: one per cheese. */
const POWER_TYPES = new Set(['arcane', 'shadow', 'draconic']);

/**
 * The slice of the catch rate data the planner needs: Moussu Picchu's populations and their mice, the Arcane, Shadow
 * and Draconic weapons, and every base and charm for the pickers.
 */
export function moussuPicchuData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, { location: LOCATION, weapons: (row) => POWER_TYPES.has(row[2]) });
}
