import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { riftMinluck, valourRiftData, type ValourRiftData } from '@/lib/valour-rift-mice';

export interface FloorsData {
  mice: Record<string, { name: string; minluck?: number }>;
  pools: ValourRiftData['pools'];
}

/** The tower's mice with their Rift minlucks, and the attraction rates by band, for the floors page. */
export function floorsData(raw: RawCatchRateData): FloorsData {
  const { mice, pools } = valourRiftData(raw);
  return {
    mice: Object.fromEntries(
      Object.entries(mice).map(([type, mouse]) => [type, { name: mouse.name, minluck: riftMinluck(mouse) }]),
    ),
    pools,
  };
}
