import type { RawCatchRateData } from '@/lib/catch-rate/data';

export const LOCATION = 'rift_bristle_woods';
export const CHEESE = 'runic_string_cheese';

/** The Acolyte Chamber's populations, by what's been cleared on the way. */
export const CHAMBERS = [
  { stage: 'Acolyte', label: 'Guard Barracks not cleared' },
  { stage: "Acolyte (Paladin's Bane)", label: 'Guard Barracks cleared' },
  { stage: "Acolyte (Paladin's Bane) (Pursued)", label: 'Guard Barracks cleared, Portal Pursuer following' },
] as const;

export type Chamber = (typeof CHAMBERS)[number]['stage'];

const STAGES = new Set<string>(CHAMBERS.map((chamber) => chamber.stage));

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
 * The slice of the catch rate data the planner needs: the Acolyte Chamber's Runic String Cheese populations and
 * their mice, the Rift weapons, and every base and charm for the pickers. Indexes are renumbered to match.
 */
export function sandCalculatorData(raw: RawCatchRateData): RawCatchRateData {
  const location = raw.locations.findIndex((entry) => entry.id === LOCATION);
  const populations = raw.populations.filter(
    (row) => row[0] === location && STAGES.has(raw.stages[row[1]]) && raw.cheeses[row[2]]?.type === CHEESE,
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
    // The chamber's mice can only be caught with Rift power.
    weapons: raw.weapons.filter((row) => row[2] === 'rift'),
    bases: raw.bases,
    charms: raw.charms,
    groups: raw.groups,
  };
}
