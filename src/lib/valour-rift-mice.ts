import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { minluck } from '@/lib/catch-rate/engine';

import { BANDS, type NormalFloorType } from './valour-rift-tower';

export const LOCATION = 'rift_valour';
export const CHEESE = 'gauntlet_string_cheese';

/** Each floor type's own mice: the one from floor 1 and its champion, which joins from floor 9. */
export const FLOOR_MICE: Record<NormalFloorType, { normal: string; champion: string }> = {
  Puppetry: { normal: 'rift_gaunt_puppet', champion: 'rift_gaunt_puppet_champ' },
  Thievery: { normal: 'rift_gaunt_thief', champion: 'rift_gaunt_thief_champ' },
  Melee: { normal: 'rift_gaunt_melee', champion: 'rift_gaunt_melee_champ' },
  Bard: { normal: 'rift_gaunt_bard', champion: 'rift_gaunt_bard_champ' },
  Magic: { normal: 'rift_gaunt_magic', champion: 'rift_gaunt_magic_champ' },
  Noble: { normal: 'rift_gaunt_noble', champion: 'rift_gaunt_noble_champ' },
  Dusty: { normal: 'rift_gaunt_dust', champion: 'rift_gaunt_dust_champ' },
};

export const TERRIFIED_ADVENTURER = 'rift_gaunt_rare';
export const BULWARK = 'rift_gaunt_monster';
export const SHADE = 'rift_gaunt_eclipse';
export const TOTAL_ECLIPSE = 'rift_gaunt_final_eclipse';

/** A floor type's normal mouse, its champion, or any other mouse by type. */
export type Slot = 'normal' | 'champion' | string;

export interface VrMouse {
  name: string;
  power: number;
  /** Rift effectiveness in percent: no other power type works on Valour Rift mice. */
  rift: number;
}

export interface ValourRiftData {
  mice: Record<string, VrMouse>;
  /** Attraction (share of hunts, 0–1) for each band in BANDS order, without and with Ultimate Umbra. */
  pools: { plain: { slot: Slot; rate: number }[][]; umbra: { slot: Slot; rate: number }[][] };
}

/**
 * The tower's attraction rates by band, from the catch rate data. Every floor type in a band shares the same rates,
 * so they come from the Puppetry floors with Puppetto and the Puppet Champion turned into the floor's own two mice.
 * (The Noble floors' rates have their two mice the wrong way round, which this also avoids.)
 */
export function valourRiftData(raw: RawCatchRateData): ValourRiftData {
  const location = raw.locations.findIndex((entry) => entry.id === LOCATION);
  const mice: Record<string, VrMouse> = {};
  const rift = 6; // Rift's place in the catch rate data's effectiveness columns.
  const want = new Set<number>();

  const poolFor = (stage: string) => {
    const stageIndex = raw.stages.indexOf(stage);
    const row = raw.populations.find((p) => p[0] === location && p[1] === stageIndex && p[3] === 0);
    if (!row) throw new Error('No Valour Rift population for ' + stage);
    const pool: { slot: Slot; rate: number }[] = [];
    for (let i = 6; i < row.length; i += 2) {
      want.add(row[i]);
      const type = String(raw.mice[row[i]][0]);
      const slot =
        type === FLOOR_MICE.Puppetry.normal ? 'normal' : type === FLOOR_MICE.Puppetry.champion ? 'champion' : type;
      pool.push({ slot, rate: row[i + 1] / 10000 });
    }
    return pool;
  };
  const pools = {
    plain: BANDS.map((band) => poolFor(band + ' - Puppetry')),
    umbra: BANDS.map((band) => poolFor('Umbra ' + band + ' - Puppetry')),
  };
  poolFor('Eclipse');
  poolFor('Umbra Eclipse');

  const floorMice = new Set(Object.values(FLOOR_MICE).flatMap(({ normal, champion }) => [normal, champion]));
  raw.mice.forEach((row, index) => {
    const type = String(row[0]);
    if (!want.has(index) && !floorMice.has(type)) return;
    mice[type] = { name: String(row[1]), power: Number(row[2]), rift: Number(row[3 + rift]) || 0 };
  });
  return { mice, pools };
}

/** The pool for one floor: the band's rates with the floor type's own two mice put in. */
export function floorPool(
  data: ValourRiftData,
  band: number,
  floorType: NormalFloorType,
  umbra: boolean,
): { type: string; rate: number }[] {
  const own = FLOOR_MICE[floorType];
  return (umbra ? data.pools.umbra : data.pools.plain)[band].map(({ slot, rate }) => ({
    type: slot === 'normal' ? own.normal : slot === 'champion' ? own.champion : slot,
    rate,
  }));
}

/** The luck that catches a Valour Rift mouse every time with a Rift trap. */
export function riftMinluck(mouse: VrMouse): number | undefined {
  return minluck(mouse.rift / 100, mouse.power);
}
