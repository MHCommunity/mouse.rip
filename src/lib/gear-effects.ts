import { getLocationForEnvironment, getTrapEffects } from './site-data';
import type { TrapEffectLocation } from '@/types';

/** What a weapon, base, or charm does in one place, from the community trap effects sheet. */
export interface GearEffect {
  /** "Iceberg", "Everywhere", or an event's name. */
  location: string;
  /** The location page, when there is one. */
  locationId: string | null;
  effects: string[];
}

/** The sheet keeps effects that work anywhere under these rows, which have no environment. */
const EVERYWHERE = new Set(['Everywhere Traps', 'Everywhere Bases', 'Everywhere Charms', 'Equipment Needed']);

/** The special effects an item has, by location, in the sheet's order. A location's effects stay together. */
export function gearEffects(type: string, table: TrapEffectLocation[] = getTrapEffects()): GearEffect[] {
  const rows = new Map<string, GearEffect>();
  for (const entry of table) {
    for (const effect of entry.effects) {
      if (!effect.items.some((item) => item.type === type)) continue;
      const location = EVERYWHERE.has(entry.location) ? 'Everywhere' : entry.location;
      const row = rows.get(location) ?? {
        location,
        locationId: entry.location_type ? (getLocationForEnvironment(entry.location_type)?.id ?? null) : null,
        effects: [],
      };
      if (!row.effects.includes(effect.effect)) row.effects.push(effect.effect);
      rows.set(location, row);
    }
  }
  return [...rows.values()];
}
