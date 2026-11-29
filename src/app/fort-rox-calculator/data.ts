import type { RawCatchRateData } from '@/lib/catch-rate/data';

export const LOCATION = 'fort_rox';

/** The trap types the planner asks for: Shadow for the weremice, Arcane for the cosmic critters. */
const POWER_TYPES = new Set(['arcane', 'shadow']);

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
 * The slice of the catch rate data the planner needs: Fort Rox's populations and their mice, the Arcane and Shadow
 * weapons, and every base and charm for the pickers. Indexes are renumbered to match.
 */
export function fortRoxData(raw: RawCatchRateData): RawCatchRateData {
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
    weapons: raw.weapons.filter((row) => POWER_TYPES.has(row[2])),
    bases: raw.bases,
    charms: raw.charms,
    groups: raw.groups,
  };
}
