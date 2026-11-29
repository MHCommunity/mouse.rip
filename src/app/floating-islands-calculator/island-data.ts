import type { Catalog, PowerType } from '@/lib/catch-rate/data';

import { CLOUD_MICE, type Boss, type IslandMouse } from './calc';

export const ISLAND_TYPES = [
  'arcane',
  'draconic',
  'forgotten',
  'hydro',
  'law',
  'physical',
  'shadow',
  'tactical',
] as const satisfies readonly PowerType[];

export type IslandType = (typeof ISLAND_TYPES)[number];

export const islandLabel = (type: string) => type.charAt(0).toUpperCase() + type.slice(1);

/** The island's mice on Cloud Cheesecake with no charm, the population the sheet worked from. */
export function islandMice(catalog: Catalog, powerType: IslandType, altitude: 'Low' | 'High'): IslandMouse[] {
  const stage = `${islandLabel(powerType)} ${altitude}`;
  const population = catalog.populations
    .filter(
      (p) => p.location === 'floating_islands' && p.stage === stage && p.cheese === 'sky_cheese' && p.charm === '-',
    )
    .sort((a, b) => b.sample - a.sample)[0];
  if (!population) return [];

  return population.mice.flatMap(({ type, rate }) => {
    const mouse = catalog.mice.get(type);
    if (!mouse) return [];
    return [
      {
        type,
        name: mouse.name,
        power: mouse.power,
        effectiveness: (mouse.effectiveness[powerType] ?? 0) / 100,
        rate: rate / 100,
        dropsResources: !CLOUD_MICE.has(type),
      },
    ];
  });
}

/** Any of the four wardens can guard a low altitude island. They share their power and effectiveness. */
const WARDENS = ['fog_warden', 'frost_warden', 'rain_warden', 'wind_warden'];

/**
 * The boss at the end of an island: one of the four wardens at low altitude, or the island's own Paragon at high
 * altitude (Paragon of the Lawless on a Law island, and so on).
 */
export function islandBoss(catalog: Catalog, powerType: IslandType, highAltitude: boolean): Boss | undefined {
  const types = highAltitude ? [`${powerType}_paragon`] : WARDENS;
  const mice = types.flatMap((type) => {
    const mouse = catalog.mice.get(type);
    return mouse ? [mouse] : [];
  });
  const [first] = mice;
  if (!first) return undefined;
  return {
    kind: highAltitude ? 'paragon' : 'warden',
    mice: mice.map(({ type, name }) => ({ type, name })),
    power: first.power,
    effectiveness: (first.effectiveness[powerType] ?? 0) / 100,
  };
}
