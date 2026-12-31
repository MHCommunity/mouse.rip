import { describe, expect, test } from 'bun:test';

import { CHAMBERS, sandCalculatorData } from '@/app/bristle-woods-sand-calculator/data';
import { fortRoxData } from '@/app/fort-rox-calculator/data';
import { furomaRiftData } from '@/app/furoma-rift-calculator/data';
import { moussuPicchuData } from '@/app/moussu-picchu-calculator/data';
import raw from '@/data/generated/catch-rate.json';
import { buildCatalog, type Population, type RawCatchRateData } from '@/lib/catch-rate/data';
import { sliceCatchRateData } from '@/lib/hunt-setup/slice';

const data = raw as unknown as RawCatchRateData;
const full = buildCatalog(data);

const sandStages = new Set<string>(CHAMBERS.map((chamber) => chamber.stage));

const routes: {
  name: string;
  slice: RawCatchRateData;
  location: string;
  population?: (population: Population) => boolean;
  powerTypes: string[];
}[] = [
  { name: 'Fort Rox', slice: fortRoxData(data), location: 'fort_rox', powerTypes: ['arcane', 'shadow'] },
  { name: 'Furoma Rift', slice: furomaRiftData(data), location: 'rift_furoma', powerTypes: ['rift'] },
  {
    name: 'Moussu Picchu',
    slice: moussuPicchuData(data),
    location: 'moussu_picchu',
    powerTypes: ['arcane', 'shadow', 'draconic'],
  },
  {
    name: 'Bristle Woods sand',
    slice: sandCalculatorData(data),
    location: 'rift_bristle_woods',
    population: (population) => sandStages.has(population.stage) && population.cheese === 'runic_string_cheese',
    powerTypes: ['rift'],
  },
];

/**
 * The pre-refactor output, rebuilt with indexOf so it doesn't share code with the slice: every table holds just what
 * the kept populations use, in first-use order.
 */
function expectedSlice(
  source: RawCatchRateData,
  location: string,
  rows: number[][],
  powerTypes: string[],
): RawCatchRateData {
  const firstUse = (indexes: number[]) => indexes.filter((value, i) => indexes.indexOf(value) === i);
  const stages = firstUse(rows.map((row) => row[1]));
  const cheeses = firstUse(rows.map((row) => row[2]));
  const charms = firstUse(rows.map((row) => row[3]));
  const mice = firstUse(rows.flatMap((row) => row.slice(6).filter((_, i) => i % 2 === 0)));
  return {
    formatVersion: source.formatVersion,
    locations: source.locations.filter((entry) => entry.id === location),
    stages: stages.map((i) => source.stages[i]),
    cheeses: cheeses.map((i) => source.cheeses[i]),
    populationCharms: charms.map((i) => source.populationCharms[i]),
    populations: rows.map(([, stage, cheese, charm, from, sample, ...pairs]) => [
      0,
      stages.indexOf(stage),
      cheeses.indexOf(cheese),
      charms.indexOf(charm),
      from,
      sample,
      ...pairs.map((value, i) => (i % 2 === 0 ? mice.indexOf(value) : value)),
    ]),
    mice: mice.map((i) => source.mice[i]),
    weapons: source.weapons.filter((row) => powerTypes.includes(row[2])),
    bases: source.bases,
    charms: source.charms,
    groups: source.groups,
  };
}

describe.each(routes)('$name slice', ({ slice, location, population, powerTypes }) => {
  const sliced = buildCatalog(slice);
  const wanted = full.populations.filter((entry) => entry.location === location && (!population || population(entry)));

  test("keeps only and all of the route's populations", () => {
    expect(wanted.length).toBeGreaterThan(0);
    expect(sliced.populations).toEqual(wanted);
  });

  test("resolves each population's cheese, charm and mice to the same names as the full catalog", () => {
    sliced.populations.forEach((entry, i) => {
      expect(sliced.cheeseName.get(entry.cheese)).toBe(full.cheeseName.get(wanted[i].cheese)!);
      expect(entry.charm).toBe(wanted[i].charm);
      for (const { type } of entry.mice) expect(sliced.mice.get(type)).toEqual(full.mice.get(type)!);
    });
  });

  test('carries no stage, cheese, charm or mouse that no population uses', () => {
    expect(slice.stages.length).toBe(new Set(wanted.map((entry) => entry.stage)).size);
    expect(slice.cheeses.length).toBe(new Set(wanted.map((entry) => entry.cheese)).size);
    expect(slice.populationCharms.length).toBe(new Set(wanted.map((entry) => entry.charm)).size);
    expect(slice.mice.length).toBe(new Set(wanted.flatMap((entry) => entry.mice.map((mouse) => mouse.type))).size);
  });

  test('matches the output from before the slicing was shared', () => {
    const index = data.locations.findIndex((entry) => entry.id === location);
    const rows = data.populations.filter(
      (row, i) => row[0] === index && (!population || population(full.populations[i])),
    );
    expect(slice).toEqual(expectedSlice(data, location, rows, powerTypes));
  });
});

test('an unknown location slices to nothing but keeps the item tables', () => {
  const slice = sliceCatchRateData(data, { location: 'nowhere' });
  expect(slice.locations).toEqual([]);
  expect(slice.populations).toEqual([]);
  expect(slice.mice).toEqual([]);
  expect(slice.weapons).toBe(data.weapons);
});
