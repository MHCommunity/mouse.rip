import { z } from 'zod';
import { archiveEndpoint, exportArchiveRows, snapshotId, type HuntArchive } from './hunt-archive';

const count = z.int().nonnegative();
export const stageIds = z
  .array(count)
  .max(16)
  .refine((ids) => ids.every((id, i) => i === 0 || id > ids[i - 1]));
const setup = z.object({ cheese: count, stages: stageIds, charm: z.union([z.literal('any'), count.nullable()]) });
export type MouseSetup = z.infer<typeof setup>;
export const charmToken = (charm: MouseSetup['charm']) =>
  charm === null ? 'unknown' : charm === 0 ? 'none' : String(charm);
const fields = z.object({ location: count, item: count, setup: setup.optional() });
const selection = fields
  .extend({ mouse: z.union([count, z.literal('all')]) })
  .refine(({ mouse, setup }) => (mouse === 'all' ? !!setup : !setup || setup.charm === 'any'));
export type LootSelection = z.infer<typeof selection>;
const month = z.object({
  month: z.string(),
  coverage: z.enum(['missing', 'partial', 'complete']),
  observed_days: count,
  catches: count.nullable(),
  drop_hunts: count.nullable(),
  total_quantity: count.nullable(),
});
export type LootMonth = z.infer<typeof month>;
const trend = z.object({
  meta: fields.extend({ mouse: count.optional(), snapshot_id: z.string(), count }),
  data: z.array(month).max(1000),
});

const pageSize = 1000;
const idPage = z.object({
  meta: z.object({
    snapshot_id: z.string(),
    offset: count,
    count,
    total: count,
    limit: z.literal(pageSize),
    has_more: z.boolean(),
    next_offset: count.nullable(),
  }),
  data: z.array(z.object({ id: count, name: z.string().nullable() })).max(pageSize),
});

async function request(url: URL, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
  if (!response.ok) throw new Error('Archive request failed');
  return response.json();
}

export async function archiveChoices(
  kind: 'mice' | 'locations' | 'loot' | 'cheese' | 'stages' | 'charms',
  snapshot: string,
  signal: AbortSignal,
) {
  const rows = new Map<number, string>();
  let total: number | undefined;
  for (;;) {
    const url = new URL('ids/' + kind, archiveEndpoint);
    const offset = rows.size;
    url.search = new URLSearchParams({ snapshot, offset: String(offset), limit: String(pageSize) }).toString();
    const { data, meta } = idPage.parse(await request(url, signal));
    total ??= meta.total;
    const next = offset + data.length;
    if (
      meta.snapshot_id !== snapshot ||
      meta.total !== total ||
      meta.offset !== offset ||
      meta.count !== data.length ||
      data.length !== Math.min(pageSize, total - offset) ||
      meta.has_more !== next < total ||
      meta.next_offset !== (next < total ? next : null)
    ) {
      throw new Error('Incomplete archive index');
    }
    for (const { id, name } of data) {
      if (rows.has(id)) throw new Error('Repeated archive ID');
      rows.set(id, name?.trim() || 'Unknown');
    }
    if (!meta.has_more) break;
  }
  const names = new Set<string>();
  const repeated = new Set<string>();
  for (const name of rows.values()) {
    if (names.has(name)) repeated.add(name);
    names.add(name);
  }
  return [...rows]
    .map(([id, name]) => ({
      value: String(id),
      aliases: String(id),
      name: repeated.has(name) || name === 'Unknown' ? name + ' (MHCT ' + id + ')' : name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

export function readTrend(input: unknown, archive: HuntArchive, query: LootSelection) {
  selection.parse(query);
  const { meta, data } = trend.parse(input);
  const calendar = archive.coverage.months;
  if (
    meta.snapshot_id !== archive.snapshot_id ||
    meta.count !== data.length ||
    data.length !== calendar.length ||
    meta.location !== query.location ||
    meta.item !== query.item ||
    (meta.mouse ?? 'all') !== query.mouse ||
    meta.setup?.cheese !== query.setup?.cheese ||
    meta.setup?.charm !== query.setup?.charm ||
    meta.setup?.stages.join(',') !== query.setup?.stages.join(',')
  )
    throw new Error('Unexpected trend');
  for (const [i, row] of data.entries()) {
    const expected = calendar[i];
    const coverage = !expected.observed_days ? 'missing' : expected.partial ? 'partial' : 'complete';
    if (row.month !== expected.month || row.observed_days !== expected.observed_days || row.coverage !== coverage)
      throw new Error('Inconsistent archive coverage');
    const { catches, drop_hunts, total_quantity } = row;
    if (coverage === 'missing') {
      if (catches !== null || drop_hunts !== null || total_quantity !== null)
        throw new Error('Observations without coverage');
    } else if (
      catches === null ||
      catches > expected.catches ||
      drop_hunts === null ||
      drop_hunts > catches ||
      total_quantity === null ||
      total_quantity < drop_hunts ||
      (!drop_hunts && total_quantity)
    ) {
      throw new Error('Inconsistent drop counts');
    }
  }
  return data;
}

export async function fetchTrend(archive: HuntArchive, query: LootSelection, signal: AbortSignal) {
  const url = new URL('trend', archiveEndpoint);
  const { mouse, location, item, setup } = selection.parse(query);
  url.search = new URLSearchParams({
    snapshot: archive.snapshot_id,
    id_type: 'mhct',
    ...(mouse !== 'all' && { mouse: String(mouse) }),
    location: String(location),
    item: String(item),
  }).toString();
  if (setup) {
    url.searchParams.set('cheese', String(setup.cheese));
    url.searchParams.set('charm', charmToken(setup.charm));
    for (const stage of setup.stages.length ? setup.stages : ['-']) url.searchParams.append('stage', String(stage));
  }
  return readTrend(await request(url, signal), archive, query);
}

// Sparse months with catches but no positive item rows still contribute to the denominator.
export function summarizeTrend(rows: LootMonth[]) {
  let catches = 0,
    drops = 0,
    quantity = 0,
    observed = 0;
  for (const row of rows) {
    if (row.catches === null) continue;
    observed += row.observed_days;
    catches += row.catches;
    drops += row.drop_hunts!;
    quantity += row.total_quantity!;
  }
  return {
    observed,
    catches: observed ? catches : null,
    drops: observed ? drops : null,
    quantity: observed ? quantity : null,
    likelihood: catches ? (100 * drops) / catches : null,
    perCatch: catches ? quantity / catches : null,
  };
}

type TrendSource = Pick<HuntArchive, 'snapshot_id' | 'method_version'>;

function trendKeys(archive: TrendSource, query: LootSelection) {
  const { mouse, location, item, setup } = selection.parse(query);
  const keys = {
    snapshot_id: snapshotId.parse(archive.snapshot_id),
    method_version: z.literal(1).parse(archive.method_version),
    mhct_mouse_id: mouse === 'all' ? null : mouse,
    mhct_location_id: location,
    mhct_loot_id: item,
    ...(setup && {
      mhct_cheese_id: setup.cheese,
      mhct_stage_ids: setup.stages.join('|') || 'none',
      charm: charmToken(setup.charm),
    }),
  };
  return { keys, setup };
}

export function exportTrend(archive: TrendSource, query: LootSelection, rows: LootMonth[], format: 'csv' | 'json') {
  const { keys } = trendKeys(archive, query);
  return exportArchiveRows(
    rows.map((row) => {
      const { likelihood, perCatch } = summarizeTrend([row]);
      return { ...keys, ...row, drop_likelihood: likelihood, drops_per_catch: perCatch };
    }),
    format,
  );
}

export function trendSql(archive: TrendSource, query: LootSelection, first: string, last: string) {
  const { keys, setup } = trendKeys(archive, query);
  const start = z.iso.date().parse(first + '-01');
  const end = z.iso.date().parse(last + '-01');
  if (end < start) throw new Error('Reversed trend period');
  // Reduce stage tags only for matching catches. The full hunt_stages view groups the entire archive.
  const mouseFilter = keys.mhct_mouse_id === null ? 'mouse_id IS NOT NULL' : 'mouse_id = ' + keys.mhct_mouse_id;
  const charmFilter =
    !setup || setup.charm === 'any'
      ? ''
      : setup.charm === null
        ? ' AND charm_id IS NULL'
        : ' AND charm_id = ' + setup.charm;
  const setupJoin = setup ? ' LEFT JOIN hunt_stage USING (hunt_id, hunt_date)' : '';
  const setupFilter = setup ? ` AND cheese_id = ${setup.cheese}` : '';
  const stageFilter = setup
    ? `\n    GROUP BY hunt_id, hunt_date\n    HAVING list_sort(list_distinct(list(stage_id))) = [${setup.stages.join(', ')}]`
    : '';
  const setupColumns = setup
    ? `\n       ${keys.mhct_cheese_id} AS mhct_cheese_id, '${keys.mhct_stage_ids}' AS mhct_stage_ids, '${keys.charm}' AS charm,`
    : '';
  const dates = `hunt_date >= DATE '${start}' AND hunt_date < DATE '${end}' + INTERVAL '1 month'`;
  return `-- Load tables.sql and views.sql from MHCT snapshot ${keys.snapshot_id}.
WITH calendar AS (
  SELECT d::DATE AS m
  FROM generate_series(DATE '${start}', DATE '${end}', INTERVAL '1 month') AS months(d)
), observed AS (
  SELECT date_trunc('month', hunt_date)::DATE AS m, count(DISTINCT hunt_date) AS days
  FROM hunts
  WHERE ${dates}
  GROUP BY 1
), monthly AS (
  SELECT date_trunc('month', hunt_date)::DATE AS m,
         count(*) AS catches, count(quantity) AS drop_hunts, sum(quantity)::BIGINT AS total_quantity
  FROM (
    SELECT hunt_id, hunt_date FROM hunts${setupJoin}
    WHERE caught AND ${mouseFilter} AND location_id = ${keys.mhct_location_id}${setupFilter}${charmFilter}
      AND ${dates}${stageFilter}
  ) h
  LEFT JOIN (
    SELECT hunt_id, hunt_date, quantity FROM loot_per_hunt_item
    WHERE loot_id = ${keys.mhct_loot_id} AND ${dates}
  ) l USING (hunt_id, hunt_date)
  GROUP BY 1
), counts AS (
  SELECT strftime(m, '%Y-%m') AS month,
         CASE WHEN days IS NULL THEN 'missing'
              WHEN days < day(last_day(m)) THEN 'partial' ELSE 'complete' END AS coverage,
         coalesce(days, 0) AS observed_days,
         CASE WHEN days IS NOT NULL THEN coalesce(catches, 0) END AS catches,
         CASE WHEN days IS NOT NULL THEN coalesce(drop_hunts, 0) END AS drop_hunts,
         CASE WHEN days IS NOT NULL THEN coalesce(total_quantity, 0) END AS total_quantity
  FROM calendar LEFT JOIN observed USING (m) LEFT JOIN monthly USING (m)
)
SELECT '${keys.snapshot_id}' AS snapshot_id, ${keys.method_version} AS method_version,
       ${keys.mhct_mouse_id ?? 'NULL'} AS mhct_mouse_id, ${keys.mhct_location_id} AS mhct_location_id, ${keys.mhct_loot_id} AS mhct_loot_id,${setupColumns}
       counts.*, 100.0 * drop_hunts / nullif(catches, 0) AS drop_likelihood,
       total_quantity / nullif(catches, 0) AS drops_per_catch
FROM counts ORDER BY month;
`;
}
