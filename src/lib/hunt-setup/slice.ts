import type { RawCatchRateData } from '../catch-rate/data';

type ItemRow = RawCatchRateData['weapons'][number];

export interface SliceOptions {
  /** Location id, as in `raw.locations`. */
  location: string;
  /** Narrows the location's populations further, given the full dataset to resolve the row's indexes against. */
  populations?: (row: number[], raw: RawCatchRateData) => boolean;
  /** Which weapons to keep. All of them when left out. */
  weapons?: (row: ItemRow) => boolean;
  /** Which bases to keep. All of them when left out. */
  bases?: (row: ItemRow) => boolean;
  /** Which charms to keep. All of them when left out. */
  charms?: (row: ItemRow) => boolean;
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
 * One location's share of the catch rate data, so a calculator page ships a few kilobytes instead of the whole
 * catalog. Populations point into the other tables by position, so every stage, cheese, charm and mouse they use is
 * copied over in first-use order and the indexes are renumbered to match.
 */
export function sliceCatchRateData(raw: RawCatchRateData, options: SliceOptions): RawCatchRateData {
  const location = raw.locations.findIndex((entry) => entry.id === options.location);
  const populations = raw.populations.filter(
    (row) => row[0] === location && (!options.populations || options.populations(row, raw)),
  );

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
  // After the six fixed columns, rows alternate mouse index and attraction rate.
  const mice = keep(
    raw.mice,
    populations.flatMap((row) => row.slice(6).filter((_, i) => i % 2 === 0)),
  );

  const at = (map: Map<number, number>, old: number) => map.get(old) ?? 0;
  return {
    formatVersion: raw.formatVersion,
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
    weapons: options.weapons ? raw.weapons.filter(options.weapons) : raw.weapons,
    bases: options.bases ? raw.bases.filter(options.bases) : raw.bases,
    charms: options.charms ? raw.charms.filter(options.charms) : raw.charms,
    groups: raw.groups,
  };
}
