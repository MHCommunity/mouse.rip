import { z } from './archive-zod';
import type { HuntArchive } from './hunt-archive';

const count = z.int().nonnegative();
const positive = z.int().positive();
const rate = z.number().min(0).max(100);
const entity = z.object({ id: count, name: z.string().nullable(), count: positive });
const mice = z.array(entity.extend({ catches: count }).refine((row) => row.catches <= row.count));
const dropRates = z
  .array(
    entity
      .extend({ catches: positive, sources: positive })
      .refine((row) => row.sources <= row.count && row.count <= row.catches),
  )
  .optional();
const overview = z.object({
  years: z.array(
    z
      .object({
        year: positive,
        days: positive.max(366),
        hunts: positive,
        encounters: count,
        catches: count,
        luck: z.number().nullable(),
      })
      .refine((y) => y.catches <= y.encounters && y.encounters <= y.hunts),
  ),
  weeks: z.array(z.object({ monday: z.iso.date(), hunts: positive, contributors: positive.nullable() })),
  busiest_day: z.object({ day: z.iso.date(), hunts: positive }),
  last_failed_attraction: z.iso.date().nullable(),
  comparisons: z.array(
    z.object({
      from_year: positive,
      to_year: positive,
      pairs: positive,
      encounters: positive,
      before: rate,
      after: rate,
    }),
  ),
  busiest_locations: z.array(entity),
  common_loot: z.array(entity),
  rarest_loot: z.array(entity),
  lowest_drop_rate: dropRates,
  regular_drop_rate: dropRates,
  likely_mouse_drops: z
    .array(
      entity
        .extend({
          mouse_id: count,
          location_id: count,
          mouse_name: z.string().nullable(),
          location_name: z.string().nullable(),
          catches: positive,
          months: positive.min(5),
          covered: positive,
        })
        .refine(
          (row) =>
            row.months <= row.count &&
            row.count <= row.covered &&
            row.covered <= row.catches &&
            row.covered >= 0.9 * row.catches,
        ),
    )
    .optional(),
  most_encountered: mice,
  fewest_catches: mice,
  lowest_catch_rate: mice,
});

export function archiveStats(input: unknown, archive: HuntArchive) {
  const data = overview.parse(input);
  const { months, first_hunt, last_hunt } = archive.coverage;
  const first = first_hunt.slice(0, 10),
    last = last_hunt.slice(0, 10);
  const totals = new Map<number, { hunts: number; catches: number; days: number }>();
  for (const m of months) {
    if (!m.hunts) continue;
    const year = Number(m.month.slice(0, 4));
    const row = totals.get(year) ?? { hunts: 0, catches: 0, days: 0 };
    row.hunts += m.hunts;
    row.catches += m.catches;
    row.days += m.observed_days;
    totals.set(year, row);
  }
  for (const y of data.years) {
    const row = totals.get(y.year);
    if (!row || row.hunts !== y.hunts || row.catches !== y.catches || row.days !== y.days)
      throw new Error('Incorrect annual totals');
    totals.delete(y.year);
  }
  if (totals.size) throw new Error('Incomplete annual totals');
  let previous = '';
  for (const w of data.weeks) {
    const day = new Date(w.monday);
    if (
      day.getUTCDay() !== 1 ||
      w.monday <= previous ||
      w.monday < first ||
      day.getTime() + 6 * 86400000 > Date.parse(last) ||
      (w.contributors ?? 0) > w.hunts
    )
      throw new Error('Invalid week');
    previous = w.monday;
  }

  // Keep gaps on the time axis and leave partial years at either edge out of comparisons.
  const annual = [];
  for (let year = Number(first.slice(0, 4)); year <= Number(last.slice(0, 4)); year++) {
    if (first > year + '-01-01' || last < year + '-12-31') continue;
    const row = data.years.find((y) => y.year === year);
    const weeks = data.weeks.filter((w) => w.monday.startsWith(String(year)) && w.contributors !== null);
    const contributors = weeks.reduce((n, w) => n + (w.contributors ?? 0), 0);
    annual.push({
      month: year + '-01',
      observed_days: row?.days ?? 0,
      catches: row?.catches ?? 0,
      encounters: row?.encounters ?? 0,
      rate: row?.encounters ? (100 * row.catches) / row.encounters : null,
      luck: row?.luck ?? null,
      weeks: weeks.length,
      contributors: weeks.length ? contributors / weeks.length : null,
      hunts: contributors ? weeks.reduce((n, w) => n + w.hunts, 0) / contributors : null,
    });
  }
  const years = annual.map((y) => Number(y.month.slice(0, 4)));
  const comparisons = data.comparisons.filter((c) => c.to_year === years.at(-1) && years.includes(c.from_year));
  return { ...data, annual, comparisons, encounters: data.years.reduce((n, y) => n + y.encounters, 0) };
}

export type Stats = ReturnType<typeof archiveStats>;
