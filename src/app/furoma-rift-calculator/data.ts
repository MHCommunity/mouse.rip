import type { RawCatchRateData } from '@/lib/catch-rate/data';

import { FRAGMENT, LOOT_ITEMS, type LootItem, type PagodaLoot } from './calc';

export const LOCATION = 'rift_furoma';

export const TOAST_SHEET = 'https://docs.google.com/spreadsheets/d/1FN-fIGz2uBnAUQTe-Ejcd04I_4WmXc3cyRhDObSigII/edit';
export const ULVER_SHEET = 'https://docs.google.com/spreadsheets/d/1WJ1gvQM9AQnefBlPgXM8L_U3Ehq_nu136vvtm556_os/edit';
export const PAGODA = 'Pagoda';
export const TRAINING_GROUNDS = 'Training Grounds';

/** A row of item-drops.json: one mouse that drops the item. */
export interface ItemDropper {
  mouse_slug: string;
  locations: string[];
  /** Percent of catches. */
  drop_likelihood: number;
  min: number;
  max: number;
}

/** Keeps the entries of `source` that `used` points at, and maps each old index to its new one. */
function keep<T>(source: T[], used: Iterable<number>): { rows: T[]; index: Map<number, number> } {
  const index = new Map<number, number>();
  const rows: T[] = [];
  for (const old of used) {
    if (index.has(old)) continue;
    index.set(old, rows.length);
    rows.push(source[old]);
  }
  return { rows, index };
}

/**
 * The slice of the catch rate data the planner needs: the Furoma Rift's populations and their mice, the Rift
 * weapons (Pagoda and Training Grounds mice only take Rift power), and every base and charm for the pickers.
 * Indexes are renumbered to match.
 */
export function furomaRiftData(raw: RawCatchRateData): RawCatchRateData {
  const location = raw.locations.findIndex((entry) => entry.id === LOCATION);
  const populations = raw.populations.filter((row) => row[0] === location);

  const stages = keep(
    raw.stages,
    populations.map((row) => row[1]),
  );
  const cheeses = keep(
    raw.cheeses,
    populations.map((row) => row[2]),
  );
  const charms = keep(
    raw.populationCharms,
    populations.map((row) => row[3]),
  );
  const mice = keep(
    raw.mice,
    populations.flatMap((row) => row.slice(6).filter((_, i) => i % 2 === 0)),
  );

  const at = (map: Map<number, number>, old: number) => map.get(old) ?? 0;
  return {
    locations: location < 0 ? [] : [raw.locations[location]],
    stages: stages.rows,
    cheeses: cheeses.rows,
    populationCharms: charms.rows,
    populations: populations.map(([, stage, cheese, charm, source, sample, ...pairs]) => [
      0,
      at(stages.index, stage),
      at(cheeses.index, cheese),
      at(charms.index, charm),
      source,
      sample,
      ...pairs.map((value, i) => (i % 2 === 0 ? at(mice.index, value) : value)),
    ]),
    mice: mice.rows,
    weapons: raw.weapons.filter((row) => row[2] === 'rift'),
    bases: raw.bases,
    charms: raw.charms,
    groups: raw.groups,
  };
}

/** What each Furoma Rift mouse drops a catch, from MHCT's item drop rates. */
export function pagodaLoot(drops: Record<string, ItemDropper[]>): PagodaLoot {
  const loot: PagodaLoot = {};
  for (const item of LOOT_ITEMS) {
    for (const row of drops[String(item.id)] ?? []) {
      if (!row.locations.includes('Furoma Rift')) continue;
      const mouse = row.mouse_slug.replaceAll('-', '_');
      const chance = row.drop_likelihood / 100;
      loot[mouse] ??= { perCatch: {}, fragmentChance: 0 };
      loot[mouse].perCatch[item.type as LootItem] = chance * ((row.min + row.max) / 2);
      if (item.type === FRAGMENT) loot[mouse].fragmentChance = chance;
    }
  }
  return loot;
}
