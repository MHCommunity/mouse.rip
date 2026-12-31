import 'server-only';

import type { RawCatchRateData } from '@/lib/catch-rate/data';
import { attractionRate } from '@/lib/catch-rate/engine';
import { getAllMice, getCatchRateData, getLocationLoot, getMouseDrops } from '@/lib/game-data';
import type { LocationLootRow } from '@/types';

/** Where a location's loot-per-hunt figures come from: its most hunted stage and cheese, with no particular charm. */
export interface LootReference {
  cheese: string;
  cheeseType: string;
  /** '-' for a location without stages. */
  stage: string;
  /** Hunts behind the attraction rates; 0 when the source doesn't publish one. */
  sample: number;
  /** Items a hunt, by item id, counting every attracted mouse as caught. */
  perHunt: Record<number, number>;
}

/** The location a loot table belongs to, by name, from the table itself. */
function tableName(rows: LocationLootRow[], names: string[]): string | undefined {
  const key = (list: LocationLootRow[]) => list.map((row) => row.id + ':' + row.mouse_slug).join(',');
  const wanted = key(rows);
  return names.find((name) => key(getLocationLoot(name)) === wanted);
}

/**
 * Items each hunt brings in at a location: every mouse's share of the attraction at the location's most hunted
 * setup, times the share of hunts that attract anything with that cheese, times what the mouse drops a catch. Only
 * the items in the location's own loot table count. Undefined when the catch rate data has no plain population.
 */
export function lootReference(
  rows: LocationLootRow[],
  raw: RawCatchRateData = getCatchRateData(),
): LootReference | undefined {
  if (rows.length === 0) return undefined;
  const name = tableName(
    rows,
    raw.locations.map((location) => location.name),
  );
  const location = raw.locations.findIndex((entry) => entry.name === name);
  if (location < 0) return undefined;
  const plain = raw.populationCharms.indexOf('-');
  // MHCT's rates come with a sample size, so the biggest sample is the most hunted setup. MH-Tools' don't.
  let best: number[] | undefined;
  for (const row of raw.populations) {
    if (row[0] !== location || row[3] !== plain) continue;
    if (!best || (row[4] === 0 && (best[4] !== 0 || row[5] > best[5]))) best = row;
  }
  if (!best) return undefined;

  const table = new Set(rows.map((row) => row.id));
  const idByType = new Map(getAllMice().map((mouse) => [mouse.type, mouse.id]));
  const cheese = raw.cheeses[best[2]];
  const attracted = attractionRate(cheese.type, 0);
  const pairs = best.slice(6);
  const total = pairs.reduce((sum, value, index) => (index % 2 ? sum + value : sum), 0);
  const perHunt: Record<number, number> = {};
  for (let i = 0; i < pairs.length; i += 2) {
    const id = idByType.get(String(raw.mice[pairs[i]][0]));
    if (id === undefined || total <= 0) continue;
    const share = (pairs[i + 1] / total) * attracted;
    for (const drop of getMouseDrops(id)) {
      if (table.has(drop.id)) perHunt[drop.id] = (perHunt[drop.id] ?? 0) + share * drop.drops_per_catch;
    }
  }
  return { cheese: cheese.name, cheeseType: cheese.type, stage: raw.stages[best[1]], sample: best[5], perHunt };
}
