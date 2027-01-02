import { z } from './archive-zod';
import { EVENTS } from './event-records';
import type { EventSelection } from './archive-link';
import { snapshotId, type HuntArchive } from './hunt-archive';

export function archiveEvents({ coverage }: HuntArchive) {
  return EVENTS.flatMap(({ id, name, years }) => {
    const seasons = years.flatMap(({ name, start, end }) =>
      start && end && start <= coverage.last_hunt.slice(0, 10) && end >= coverage.first_hunt.slice(0, 10)
        ? [{ name, start, end }]
        : [],
    );
    return seasons.length ? [{ id, name, seasons, dates: seasons.map((s) => s.start + '_' + s.end).join(',') }] : [];
  });
}
export type ArchiveEvent = ReturnType<typeof archiveEvents>[number];

const item = z.tuple([z.int().nonnegative(), z.int().positive(), z.int().positive()]);
const day = z.tuple([z.iso.date(), z.int().positive(), z.array(item)]);
const file = z.array(day);

export function eventLoot({ coverage }: HuntArchive, event: ArchiveEvent, lootId: number, source: unknown) {
  const missing = new Set(coverage.missing_days);
  const observed = (date: string) =>
    date >= coverage.first_hunt.slice(0, 10) && date <= coverage.last_hunt.slice(0, 10) && !missing.has(date);
  const days = new Map<string, { catches: number; drops: number; quantity: number }>();
  let last = '';
  for (const [date, catches, items] of file.parse(source)) {
    if (date <= last || !observed(date)) throw new Error('Invalid catch date');
    last = date;
    const entry = { catches, drops: 0, quantity: 0 };
    let previous = -1;
    for (const [id, drops, quantity] of items) {
      if (id <= previous || drops > catches || quantity < drops) throw new Error('Invalid daily drops');
      previous = id;
      if (id === lootId) Object.assign(entry, { drops, quantity });
    }
    days.set(date, entry);
  }

  // Only covered dates can contribute a zero. Keep months outside the snapshot in partial seasons.
  function summarize(start: string, end: string) {
    let observed_days = 0,
      calendar_days = 0,
      catches = 0,
      drops = 0,
      quantity = 0;
    const through = Date.parse(end);
    for (let ms = Date.parse(start); ms <= through; ms += 86400000) {
      calendar_days++;
      const date = new Date(ms).toISOString().slice(0, 10);
      if (!observed(date)) continue;
      observed_days++;
      const record = days.get(date);
      if (record) {
        catches += record.catches;
        drops += record.drops;
        quantity += record.quantity;
      }
    }
    return {
      start,
      end,
      observed_days,
      calendar_days,
      catches: observed_days ? catches : null,
      drop_hunts: observed_days ? drops : null,
      total_quantity: observed_days ? quantity : null,
      drop_likelihood: catches ? (100 * drops) / catches : null,
    };
  }
  return event.seasons.map(({ start, end, name }) => ({
    name,
    months: monthRanges(start, end).map((range) => summarize(range.start, range.end)),
    ...summarize(start, end),
  }));
}

function monthRanges(start: string, end: string) {
  const months = [];
  for (let from = start; from <= end;) {
    const [year, month] = from.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    months.push({ start: from, end: lastDay < end ? lastDay : end });
    from = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  }
  return months;
}

export function selectedEvent(archive: HuntArchive, q: EventSelection) {
  return archiveEvents(archive).find((e) => e.id === q.event && e.dates === q.dates);
}

export function eventLootSql(archive: HuntArchive, q: EventSelection) {
  const event = selectedEvent(archive, q);
  if (!event) throw new Error('Event dates do not match this snapshot.');
  const snapshot = snapshotId.parse(archive.snapshot_id);
  z.literal(1).parse(archive.method_version);
  const location = z.int().nonnegative().parse(q.location);
  const loot = z.int().nonnegative().parse(q.item);
  const eventId = z
    .string()
    .regex(/^[a-z_]+$/)
    .parse(event.id);
  const date = (value: string) => "DATE '" + z.iso.date().parse(value) + "'";
  const periods = event.seasons.flatMap((season) =>
    [season, ...monthRanges(season.start, season.end)].map(
      ({ start, end }, i) => `(${date(season.start)}, '${i ? 'month' : 'season'}', ${date(start)}, ${date(end)})`,
    ),
  );
  // Separate scans let DuckDB skip row groups between seasons. Merge overlapping dates
  // before UNION ALL so a hunt appears at most once in the daily totals.
  const windows: { start: string; end: string }[] = [];
  for (const { start, end } of event.seasons.toSorted((a, b) => a.start.localeCompare(b.start))) {
    const last = windows.at(-1);
    if (!last || start > last.end) windows.push({ start, end });
    else if (end > last.end) last.end = end;
  }
  const scan = (table: 'hunts' | 'hunt_loot') =>
    windows
      .map(({ start, end }) => `SELECT * FROM ${table} WHERE hunt_date BETWEEN ${date(start)} AND ${date(end)}`)
      .join('\n  UNION ALL\n  ');
  // Keep all hunt dates for coverage. A day with hunts elsewhere is a zero for this location.
  return `WITH periods(season_start, period, first_day, last_day) AS (VALUES
  ${periods.join(',\n  ')}
), event_hunts AS NOT MATERIALIZED (
  ${scan('hunts')}
), event_loot AS (
  ${scan('hunt_loot')}
), drops AS (
  SELECT hunt_id, hunt_date, sum(amount)::BIGINT AS quantity
  FROM event_loot
  WHERE loot_id = ${loot} AND amount > 0
  GROUP BY hunt_id, hunt_date
), catches AS (
  SELECT hunt_id, hunt_date FROM event_hunts
  WHERE caught AND mouse_id IS NOT NULL AND location_id = ${location}
), daily AS (
  SELECT hunt_date, count(hunt_id) AS catches, count(quantity) AS drop_hunts,
         coalesce(sum(quantity), 0)::BIGINT AS total_quantity
  FROM (SELECT DISTINCT hunt_date FROM event_hunts) days
  LEFT JOIN (catches LEFT JOIN drops USING (hunt_id, hunt_date)) USING (hunt_date)
  GROUP BY hunt_date
)
SELECT '${snapshot}' AS snapshot_id, '${eventId}' AS event,
       ${location} AS mhct_location_id, ${loot} AS mhct_loot_id,
       season_start, period, first_day AS "start", last_day AS "end",
       count(hunt_date) AS observed_days, last_day - first_day + 1 AS calendar_days,
       sum(catches)::BIGINT AS catches, sum(drop_hunts)::BIGINT AS drop_hunts,
       sum(total_quantity)::BIGINT AS total_quantity,
       100.0 * sum(drop_hunts) / nullif(sum(catches), 0) AS drop_likelihood
FROM periods LEFT JOIN daily ON hunt_date BETWEEN first_day AND last_day
GROUP BY season_start, period, first_day, last_day
ORDER BY season_start DESC, period DESC, first_day;`;
}
