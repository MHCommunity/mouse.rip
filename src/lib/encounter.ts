import type { Setup } from './catch-rate/engine.ts';

// These conditions precede the ordinary minluck formula. A known requirement needn't
// be a blocker the estimator can evaluate (e.g. the hunter's current streak).
const requirements = new Map([
  ['rift_acolyte', 'Drain the Absolute Acolyte’s sand first.'],
  ['desert_boss', 'Catch all 12 Theurgy Wardens in Wave 4 first.'],
  ['desert_artillery_commander', 'Clear the guards in the Portal first.'],
  ['library_boss', 'Use a Scholar Charm to attract Zurreal and Zurreal’s Folly to catch him.'],
  ['battering_ram_night', 'Crescent and Moon Cheese keep the Battering Ram away.'],
  ['desert_beast', 'The Gargantuamouse can appear from streak 7 in the Fiery Warpath.'],
]);

export function encounterRequirement(mouseType: string) {
  return requirements.get(mouseType);
}

/** Even a sure-catch charm cannot bypass these gates. Attraction is handled by the population. */
export function blockedEncounter(
  mouseType: string,
  { location, stage, extras, weapon }: Pick<Setup, 'location' | 'stage' | 'extras' | 'weapon'>,
): string | undefined {
  if (
    (mouseType === 'rift_acolyte' && location === 'rift_bristle_woods' && extras.acolyteSand) ||
    (mouseType === 'library_boss' && weapon !== 'zurreals_folly_weapon') ||
    (location === 'desert_warpath' &&
      extras.warpathGuards &&
      ((mouseType === 'desert_boss' && stage === 'Wave 4') ||
        (mouseType === 'desert_artillery_commander' && stage === 'Portal')))
  )
    return encounterRequirement(mouseType);
}
