import { catchRequirement } from './catch-rate/encounter';

export { blockedEncounter } from './catch-rate/encounter';

/** Attraction conditions can matter even when there is no setup flag for them. */
export function encounterRequirement(mouseType: string) {
  if (mouseType === 'battering_ram_night') return 'Crescent and Moon Cheese keep the Battering Ram away.';
  if (mouseType === 'desert_beast') return 'The Gargantuamouse can appear from streak 7 in the Fiery Warpath.';
  return catchRequirement(mouseType);
}
