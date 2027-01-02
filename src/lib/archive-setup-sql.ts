import { z } from './archive-zod';
import type { LookupSelection } from './archive-link';
import { snapshotId, type HuntArchive } from './hunt-archive';

const id = z.int().nonnegative();

// The browser has verified counts for one target. Rebuild that relation from the
// normalized hunt files on desktop so the same edits work outside the explorer.
export function setupSql(archive: HuntArchive, selection: LookupSelection) {
  const snapshot = snapshotId.parse(archive.snapshot_id);
  const method = z.literal(1).parse(archive.method_version);
  const target = id.parse(selection.target);
  const loot = selection.view === 'looter';
  const per = z.enum(['hunt', 'catch']).parse(selection.per ?? 'catch');
  if ((!loot && selection.per) || (!archive.encounters && (!loot || per === 'hunt')))
    throw new Error('Unsupported setup denominator.');
  const filters = [];
  if (selection.location !== undefined) filters.push('location_id = ' + id.parse(selection.location));
  if (selection.cheese !== undefined) filters.push('cheese_id = ' + id.parse(selection.cheese));
  const base = loot ? (per === 'hunt' ? 'hunts' : 'catches') : 'attracted_hunts';
  const metrics = loot
    ? `${target} AS mhct_loot_id, catches, drop_hunts, total_quantity, first_seen, last_seen,
       '${per}' AS per, 100.0 * drop_hunts / ${base} AS drop_rate_pct,
       total_quantity / ${base} AS quantity_per_unit`
    : `${target} AS mhct_mouse_id, attracted_hunts, encounters, catches,
       100.0 * encounters / attracted_hunts AS attraction_pct,
       100.0 * catches / encounters AS catch_pct`;
  const query = `SELECT '${snapshot}' AS snapshot_id, ${method} AS method_version,
       location_id AS mhct_location_id, cheese_id AS mhct_cheese_id,
       stage_ids AS mhct_stage_ids, hunts,
       ${metrics}
FROM setup_counts${filters.length ? '\nWHERE ' + filters.join(' AND ') : ''}
ORDER BY ${base} DESC, ${loot ? 'drop_hunts' : 'encounters'} DESC, location_id, cheese_id,
         replace(stage_ids, '|', ',');`;

  const pairs = loot
    ? `drops AS (
  SELECT hunt_id, hunt_date, sum(amount)::BIGINT AS quantity
  FROM hunt_loot WHERE loot_id = ${target} AND amount > 0
  GROUP BY hunt_id, hunt_date
), pairs AS (
  SELECT DISTINCT location_id, cheese_id FROM hunts
  JOIN drops USING (hunt_id, hunt_date)
  WHERE caught AND mouse_id IS NOT NULL`
    : `pairs AS (
  SELECT DISTINCT location_id, cheese_id FROM hunts
  WHERE attracted AND mouse_id = ${target}`;
  const totals = loot
    ? `countif(caught AND mouse_id IS NOT NULL)::BIGINT AS catches,
       count(quantity) AS drop_hunts, sum(quantity)::BIGINT AS total_quantity,
       min(hunt_date) FILTER (WHERE quantity IS NOT NULL) AS first_seen,
       max(hunt_date) FILTER (WHERE quantity IS NOT NULL) AS last_seen`
    : `countif(attracted)::BIGINT AS attracted_hunts,
       countif(attracted AND mouse_id = ${target})::BIGINT AS encounters,
       countif(caught AND attracted AND mouse_id = ${target})::BIGINT AS catches`;
  const definition = `CREATE OR REPLACE TEMP VIEW setup_counts AS
WITH ${pairs}
), cohort AS MATERIALIZED (
  SELECT hunt_id, hunt_date, location_id, cheese_id, mouse_id, caught, attracted
  FROM hunts SEMI JOIN pairs USING (location_id, cheese_id)
), tags AS (
  SELECT hunt_id, hunt_date, list_sort(list_distinct(list(stage_id))) AS ids
  FROM hunt_stage SEMI JOIN cohort USING (hunt_id, hunt_date)
  GROUP BY hunt_id, hunt_date
), observations AS (
  SELECT cohort.*, coalesce(array_to_string(ids, '|'), '-') AS stage_ids${
    loot
      ? `,
       CASE WHEN caught AND mouse_id IS NOT NULL THEN quantity END AS quantity`
      : ''
  }
  FROM cohort LEFT JOIN tags USING (hunt_id, hunt_date)${
    loot
      ? `
  LEFT JOIN drops USING (hunt_id, hunt_date)`
      : ''
  }
)
SELECT location_id, cheese_id, stage_ids,
       ${archive.encounters ? 'count(*)' : 'NULL::BIGINT'} AS hunts, ${totals}
FROM observations GROUP BY location_id, cheese_id, stage_ids
HAVING ${loot ? 'drop_hunts' : 'encounters'} > 0;

`;
  return { query, definition };
}
