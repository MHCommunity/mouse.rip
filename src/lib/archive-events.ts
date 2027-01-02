import { z } from 'zod';
import { EVENTS } from './event-records';
import type { HuntArchive } from './hunt-archive';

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
  return event.seasons.map(({ start, end, name }) => {
    const months = [];
    for (let from = start; from <= end;) {
      const [year, month] = from.split('-').map(Number);
      const lastDay = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
      months.push(summarize(from, lastDay < end ? lastDay : end));
      from = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
    }
    return { name, months, ...summarize(start, end) };
  });
}
