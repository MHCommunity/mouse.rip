import { z } from 'zod';
import { archivePages } from './archive-pages';
import { archiveEndpoint, exportArchiveRows, snapshotId, type HuntArchive } from './hunt-archive';

const id = z.int().nonnegative();
const positive = z.int().positive();
const filters = z.object({ mouse: id, item: id.optional(), location: id.optional() });
export type LocationFilters = z.infer<typeof filters>;
const drop = z.object({
  month: z.null(),
  mhct_mouse_id: id,
  mhct_location_id: id,
  mhct_loot_id: id,
  catches: positive,
  drop_hunts: positive,
  total_quantity: positive,
  min: positive,
  max: positive,
  first_seen: z.iso.date(),
  last_seen: z.iso.date(),
});
export type LocationDrop = z.infer<typeof drop>;

export async function mouseLoot(archive: HuntArchive, mouse: number, signal: AbortSignal) {
  const url = new URL('mouse-loot/' + id.parse(mouse), archiveEndpoint);
  url.search = 'id_type=mhct&interval=all';
  const rows: LocationDrop[] = [];
  const pairs = new Set<string>();
  const catches = new Map<number, number>();
  const { first_hunt, last_hunt } = archive.coverage;
  for await (const page of archivePages(url, archive.snapshot_id, signal)) {
    for (const input of page) {
      const row = drop.parse(input);
      const {
        mhct_location_id: place,
        mhct_loot_id: item,
        drop_hunts,
        total_quantity,
        min,
        max,
        first_seen,
        last_seen,
      } = row;
      const pair = place + '-' + item;
      if (
        row.mhct_mouse_id !== mouse ||
        pairs.has(pair) ||
        (catches.has(place) && catches.get(place) !== row.catches) ||
        row.catches > archive.counts.catches ||
        drop_hunts > row.catches ||
        min > max ||
        total_quantity < min * drop_hunts ||
        total_quantity > max * drop_hunts ||
        first_seen > last_seen ||
        first_seen < first_hunt.slice(0, 10) ||
        last_seen > last_hunt.slice(0, 10)
      )
        throw new Error('Inconsistent mouse loot');
      pairs.add(pair);
      catches.set(place, row.catches);
      rows.push(row);
    }
  }
  return rows.sort(
    (a, b) =>
      b.catches - a.catches ||
      a.mhct_location_id - b.mhct_location_id ||
      b.drop_hunts - a.drop_hunts ||
      a.mhct_loot_id - b.mhct_loot_id,
  );
}

export function matchingLoot(rows: LocationDrop[], { mouse, location, item }: LocationFilters) {
  return rows.filter(
    (row) =>
      row.mhct_mouse_id === mouse &&
      (location === undefined || row.mhct_location_id === location) &&
      (item === undefined || row.mhct_loot_id === item),
  );
}

export function exportLocationLoot(archive: HuntArchive, rows: LocationDrop[], format: 'csv' | 'json') {
  return exportArchiveRows(
    rows.map((row) => ({
      snapshot_id: archive.snapshot_id,
      method_version: archive.method_version,
      mhct_mouse_id: row.mhct_mouse_id,
      mhct_location_id: row.mhct_location_id,
      mhct_loot_id: row.mhct_loot_id,
      catches: row.catches,
      drop_hunts: row.drop_hunts,
      total_quantity: row.total_quantity,
      min: row.min,
      max: row.max,
      first_seen: row.first_seen,
      last_seen: row.last_seen,
      drop_likelihood: (100 * row.drop_hunts) / row.catches,
      drops_per_catch: row.total_quantity / row.catches,
    })),
    format,
  );
}

export function locationLootSql(archive: HuntArchive, query: LocationFilters) {
  const { mouse, location, item } = filters.parse(query);
  const snapshot = snapshotId.parse(archive.snapshot_id);
  const version = z.literal(1).parse(archive.method_version);
  // Count every eligible catch before limiting the loot side to positive observations.
  return `-- Load tables.sql from MHCT snapshot ${snapshot}.
WITH eligible AS (
  SELECT hunt_id, hunt_date, location_id
  FROM hunts
  WHERE caught AND mouse_id = ${mouse}${location === undefined ? '' : ' AND location_id = ' + location}
), totals AS (
  SELECT location_id, count(*) AS catches
  FROM eligible GROUP BY location_id
), per_catch AS (
  SELECT hunt_id, hunt_date, location_id, loot_id, sum(amount)::BIGINT AS quantity
  FROM eligible JOIN hunt_loot USING (hunt_id, hunt_date)
  WHERE amount > 0${item === undefined ? '' : ' AND loot_id = ' + item}
  GROUP BY hunt_id, hunt_date, location_id, loot_id
)
SELECT '${snapshot}' AS snapshot_id, ${version} AS method_version,
       ${mouse} AS mhct_mouse_id, location_id AS mhct_location_id, loot_id AS mhct_loot_id,
       catches, count(*) AS drop_hunts, sum(quantity)::BIGINT AS total_quantity,
       min(quantity) AS min, max(quantity) AS max,
       min(hunt_date) AS first_seen, max(hunt_date) AS last_seen,
       100.0 * count(*) / catches AS drop_likelihood, sum(quantity) / catches AS drops_per_catch
FROM per_catch JOIN totals USING (location_id)
GROUP BY location_id, loot_id, catches
ORDER BY catches DESC, location_id, drop_hunts DESC, loot_id;
`;
}
