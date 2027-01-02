import { z } from './archive-zod';
import type { EquipmentSelection } from './archive-link';
import { readSnapshotFile, snapshotId, type HuntArchive } from './hunt-archive';

const id = z.int().nonnegative();
const label = z.object({ id, name: z.string().nullable() });
const part = z.object({
  mouse: id,
  part: id,
  url: z.string(),
  bytes: z.int().positive().max(2097152),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const index = z.object({
  traps: z.array(label),
  bases: z.array(label),
  gift_base_id: id.nullable(),
  files: z.array(part),
});
export type EquipmentIndex = z.infer<typeof index>;

export function readEquipmentIndex(source: NonNullable<HuntArchive['equipment']>, data: unknown) {
  const parsed = index.parse(data);
  const root = source.url.slice(0, -'equipment.json'.length);
  let last = -1,
    next = 0;
  for (const file of parsed.files) {
    if (file.mouse !== last) next = 0;
    if (
      file.mouse < last ||
      file.part !== next++ ||
      file.url !== root + 'equipment/' + file.mouse + '-' + file.part + '.json'
    )
      throw new Error('Invalid equipment download');
    last = file.mouse;
  }
  for (const group of [parsed.traps, parsed.bases]) {
    if (new Set(group.map((row) => row.id)).size !== group.length) throw new Error('Repeated equipment ID');
  }
  if (parsed.gift_base_id !== null && !parsed.bases.some((b) => b.id === parsed.gift_base_id))
    throw new Error('Unknown gift base');
  return parsed;
}

export async function loadEquipmentIndex(source: NonNullable<HuntArchive['equipment']>, signal: AbortSignal) {
  return readEquipmentIndex(source, await readSnapshotFile(source, signal));
}

const positive = z.int().positive();
const rows = z
  .array(z.tuple([id, id, id.nullable(), id.nullable(), positive, id, z.array(z.tuple([id, positive, positive]))]))
  .nonempty();
type Gear = EquipmentSelection['base'];
const match = (selection: Gear, value: number | null, gift: number | null) =>
  selection === 'any' ||
  (selection === 'unknown'
    ? value === null
    : selection === 'except-gift'
      ? gift !== null && value !== gift
      : selection === value);

export function validEquipment(index: EquipmentIndex, q: EquipmentSelection) {
  const valid = (gear: Gear, group: EquipmentIndex['bases']) =>
    gear === 'any' ||
    gear === 'unknown' ||
    (gear === 'except-gift' ? index.gift_base_id !== null : group.some((row) => row.id === gear));
  return (
    [q.trap, q.compareTrap].every((x) => valid(x, index.traps)) &&
    [q.base, q.compareBase].every((x) => valid(x, index.bases))
  );
}

export function compareEquipment(archive: HuntArchive, index: EquipmentIndex, q: EquipmentSelection, parts: unknown[]) {
  if (!validEquipment(index, q)) throw new Error('Unknown equipment');
  const calendar = new Map(archive.coverage.months.map((row) => [Number(row.month.replace('-', '')), row]));
  const period = archive.coverage.months.filter((m) => m.month >= q.from && m.month <= q.through);
  const missing = period.filter((m) => !m.observed_days).length;
  const partial = period.filter((m) => m.observed_days && m.partial).length;
  const covered = period.length > missing;
  const groups = [
    { trap: q.trap, base: q.base },
    { trap: q.compareTrap, base: q.compareBase },
  ].map((gear) => ({ ...gear, encounters: 0, catches: 0, drop_hunts: 0, total_quantity: 0 }));
  const keys = new Set<string>();
  const traps = new Set(index.traps.map((t) => t.id)),
    bases = new Set(index.bases.map((b) => b.id));
  let overlap = 0;
  for (const data of parts) {
    for (const [location, month, trap, base, n, c, items] of rows.parse(data)) {
      const date = calendar.get(month);
      const key = JSON.stringify([location, month, trap, base]);
      if (
        !date?.observed_days ||
        keys.has(key) ||
        c > n ||
        n > date.hunts ||
        c > date.catches ||
        (trap !== null && !traps.has(trap)) ||
        (base !== null && !bases.has(base))
      )
        throw new Error('Invalid equipment counts');
      keys.add(key);
      let drops = 0,
        quantity = 0,
        previous = -1;
      for (const [item, count, units] of items) {
        if (item <= previous || count > c || units < count) throw new Error('Invalid item counts');
        previous = item;
        if (item === q.item) {
          drops = count;
          quantity = units;
        }
      }
      if (location !== q.location || date.month < q.from || date.month > q.through) continue;
      let matches = 0;
      for (const group of groups) {
        if (!match(group.trap, trap, null) || !match(group.base, base, index.gift_base_id)) continue;
        matches++;
        group.encounters += n;
        group.catches += c;
        group.drop_hunts += drops;
        group.total_quantity += quantity;
      }
      if (matches === 2) overlap += n;
    }
  }
  const results = groups.map(({ trap, base, encounters, catches, drop_hunts, total_quantity }) => ({
    trap,
    base,
    encounters: covered ? encounters : null,
    catches: covered ? catches : null,
    catch_pct: encounters ? (100 * catches) / encounters : null,
    drop_hunts: covered && q.item !== undefined ? drop_hunts : null,
    total_quantity: covered && q.item !== undefined ? total_quantity : null,
    drop_pct: q.item !== undefined && catches ? (100 * drop_hunts) / catches : null,
  }));
  return { results, missing, partial, overlap: covered ? overlap : null };
}

export async function loadEquipment(
  archive: HuntArchive,
  index: EquipmentIndex,
  q: EquipmentSelection,
  signal: AbortSignal,
) {
  const parts: unknown[] = [];
  for (const file of index.files) {
    if (file.mouse === q.mouse) parts.push(await readSnapshotFile(file, signal));
  }
  return compareEquipment(archive, index, q, parts);
}

function gearPredicate(column: 'trap_id' | 'base_id', choice: Gear, gift: number | null) {
  if (choice === 'any') return 'TRUE';
  if (choice === 'unknown') return column + ' IS NULL';
  // Ordinary inequality would discard missing base IDs along with Gift of the Day.
  if (choice === 'except-gift' && column === 'base_id') return 'base_id IS DISTINCT FROM ' + id.parse(gift);
  return column + ' = ' + id.parse(choice);
}

export function equipmentSql(archive: HuntArchive, index: EquipmentIndex, q: EquipmentSelection) {
  if (!validEquipment(index, q)) throw new Error('Unknown equipment');
  const snapshot = snapshotId.parse(archive.snapshot_id);
  z.literal(1).parse(archive.method_version);
  const mouse = id.parse(q.mouse);
  const location = id.parse(q.location);
  const item = id.optional().parse(q.item);
  const start = z.iso.date().parse(q.from + '-01');
  const end = z.iso.date().parse(q.through + '-01');
  if (end < start) throw new Error('Reversed equipment period');
  const dates = `hunt_date >= DATE '${start}' AND hunt_date < DATE '${end}' + INTERVAL '1 month'`;
  const matches = (trap: EquipmentSelection['trap'], base: Gear) =>
    gearPredicate('trap_id', trap, null) + ' AND ' + gearPredicate('base_id', base, index.gift_base_id);
  const a = matches(q.trap, q.base);
  const b = matches(q.compareTrap, q.compareBase);
  const loot =
    item === undefined
      ? ''
      : `
  LEFT JOIN (
    SELECT hunt_id, hunt_date, sum(amount)::BIGINT AS quantity
    FROM hunt_loot
    WHERE loot_id = ${item} AND amount > 0 AND ${dates}
    GROUP BY hunt_id, hunt_date
  ) drops USING (hunt_id, hunt_date)`;
  const totals = (side: 'A' | 'B', trap: Gear, base: Gear) =>
    `SELECT '${side}' AS setup, '${trap}' AS trap, '${base}' AS base,
         count(*) AS encounters, count(*) FILTER (WHERE caught) AS catches,
         count(*) FILTER (WHERE in_a AND in_b) AS shared_encounters,
         ${item === undefined ? 'NULL' : 'count(quantity) FILTER (WHERE caught)'} AS drop_hunts,
         ${item === undefined ? 'NULL' : 'coalesce(sum(quantity) FILTER (WHERE caught), 0)::BIGINT'} AS total_quantity
  FROM encounters WHERE in_${side.toLowerCase()}`;
  // Measure coverage across all hunts, including months with no encounters of this mouse.
  return `WITH observed AS (
  SELECT date_trunc('month', hunt_date) AS m, count(DISTINCT hunt_date) AS days
  FROM hunts
  WHERE ${dates}
  GROUP BY 1
), coverage AS (
  SELECT date_diff('month', DATE '${start}', DATE '${end}') + 1 - count(*) AS missing_months,
         count(*) FILTER (WHERE days < day(last_day(m))) AS partial_months,
         count(*) > 0 AS covered
  FROM observed
), encounters AS MATERIALIZED (
  SELECT caught, (${a}) AS in_a, (${b}) AS in_b${item === undefined ? '' : ', quantity'}
  FROM hunts${loot}
  WHERE attracted AND mouse_id = ${mouse} AND location_id = ${location}
    AND ${dates}
), totals AS (
  ${totals('A', q.trap, q.base)}
  UNION ALL
  ${totals('B', q.compareTrap, q.compareBase)}
)
SELECT '${snapshot}' AS snapshot_id, ${mouse} AS mhct_mouse_id, ${location} AS mhct_location_id,
       ${item ?? 'NULL'} AS mhct_loot_id, '${q.from}' AS "from", '${q.through}' AS through,
       missing_months, partial_months,
       CASE WHEN covered THEN shared_encounters END AS shared_encounters,
       setup, trap, base,
       CASE WHEN covered THEN encounters END AS encounters,
       CASE WHEN covered THEN catches END AS catches,
       100.0 * catches / nullif(encounters, 0) AS catch_pct,
       CASE WHEN covered THEN drop_hunts END AS drop_hunts,
       CASE WHEN covered THEN total_quantity END AS total_quantity,
       100.0 * drop_hunts / nullif(catches, 0) AS drop_pct
FROM totals CROSS JOIN coverage ORDER BY setup;`;
}
