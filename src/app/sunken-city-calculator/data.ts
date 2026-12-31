import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';
import { poolSetupLoot } from '@/lib/setup-loot';
import type { SetupLoot } from '@/types';

import { BANDS, GOLDEN_ANCHOR, OXYGEN_BURST, ZONES, bandOf, type ZoneLoot } from './calc';

export const LOCATION = 'sunken_city';

/** Sunken City mice are weak only to Hydro (MHWiki), so the planner keeps the Hydro weapons. */
export function sunkenCityData(raw: RawCatchRateData): RawCatchRateData {
  return sliceCatchRateData(raw, {
    location: LOCATION,
    // The dive zones only; Docked is for gathering canisters, which the planner doesn't cover.
    populations: (row, data) => data.stages[row[1]] !== 'Docked',
    weapons: (row) => row[2] === 'hydro',
  });
}

/** The charms whose extra drops the planner adds itself, so their catches are taken out of MHCT's averages. */
const CHARM_LOOT = new Set([GOLDEN_ANCHOR, OXYGEN_BURST]);

/** Fewer catches than this in a band and the zone's average over every band stands in. */
export const MIN_BAND_CATCHES = 100;

/**
 * Loot per catch in each zone, by depth band and over every band ("all"), pooled over every cheese since dive mice
 * have no cheese preference (MHWiki). `setups` is sunken-city-loot.json's, which only the page reads.
 */
export function zoneLoot(setups: readonly SetupLoot[]): ZoneLoot {
  const result: ZoneLoot = {};
  for (const { stage } of ZONES) {
    const byBand: ZoneLoot[string] = {};
    const pool = (match: (setup: SetupLoot) => boolean) => {
      const pooled = poolSetupLoot(setups, (setup) => setup.stage === stage && match(setup), CHARM_LOOT);
      return {
        catches: pooled.catches,
        loot: Object.fromEntries(
          Object.entries(pooled.loot).map(([item, row]) => [item, { perCatch: row.per_catch, chance: row.chance }]),
        ),
      };
    };
    const all = pool(() => true);
    if (all.catches === 0) continue;
    byBand.all = all.loot;
    for (const band of BANDS) {
      const pooled = pool((setup) => bandOf(setup.mhct_stage) === band);
      if (pooled.catches >= MIN_BAND_CATCHES) byBand[band.key] = pooled.loot;
    }
    result[stage] = byBand;
  }
  return result;
}
