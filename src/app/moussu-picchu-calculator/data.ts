import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/catch-rate/slice';
import { poolSetupLoot } from '@/lib/setup-loot';
import type { SetupLoot } from '@/types';

import { LEVELS, type Level, type LootRates } from './calc';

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

const ARCANEVINE = 'arcanevine_crafting_item';
const SHADOWVINE = 'shadowvine_crafting_item';
const DRAGON_SCALE = 'dragon_scale_crafting_item';
const WINDY_POTION = 'wind_cheese_potion';
const RAINY_POTION = 'rain_cheese_potion';

/** Whether MHCT's stage tags (such as "Rain none + Wind high") put `element` at `level`. */
const atLevel = (setup: SetupLoot, element: 'Wind' | 'Rain', level: Level) =>
  setup.mhct_stage.split(' + ').includes(`${element} ${level}`);

const perCatch = (setups: readonly SetupLoot[], match: (setup: SetupLoot) => boolean, item: string) =>
  poolSetupLoot(setups, match).loot[item]?.per_catch ?? 0;

const byLevel = (pick: (level: Level) => number) =>
  Object.fromEntries(LEVELS.map((level) => [level, pick(level)])) as Record<Level, number>;

/**
 * The planner's loot per catch from MHCT. A vine only depends on its own element's phase, so each level pools every
 * stage with that element there, whatever the other one is doing. Dragon Scales are from the storm phases, where wind
 * and rain are level, as the route climbs them. Potions pool every stage.
 */
export function moussuPicchuLoot(setups: readonly SetupLoot[]) {
  const storm = new Map(
    LEVELS.map((level) => [
      level,
      poolSetupLoot(setups, (s) => s.cheese === 'dragonvine_cheese' && s.stage === `Storm ${level}`).loot[DRAGON_SCALE],
    ]),
  );

  return {
    vines: {
      arcane: byLevel((level) =>
        perCatch(setups, (s) => s.cheese === 'wind_cheese' && atLevel(s, 'Wind', level), ARCANEVINE),
      ),
      shadow: byLevel((level) =>
        perCatch(setups, (s) => s.cheese === 'rain_cheese' && atLevel(s, 'Rain', level), SHADOWVINE),
      ),
    },
    scales: byLevel((level) => storm.get(level)?.per_catch ?? 0),
    // One extra per catch with a scale drop, regardless of how many scales fell.
    // Keep this separate because MHCT pools weapons within each phase.
    withBonus: byLevel((level) => {
      const drop = storm.get(level);
      return drop ? drop.per_catch + drop.chance : 0;
    }),
    potions: {
      windy: perCatch(setups, (s) => s.cheese === 'glowing_gruyere_cheese', WINDY_POTION),
      rainy: perCatch(setups, (s) => s.cheese === 'glowing_gruyere_cheese', RAINY_POTION),
    },
  } satisfies LootRates & { withBonus: LootRates['scales'] };
}

export type StormLoot = ReturnType<typeof moussuPicchuLoot>;
